import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction } from '../users/schemas/audit-log.schema';
import { AccountStatus } from '../users/schemas/user.schema';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Types } from 'mongoose';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private generateTokenPair(user: any) {
    const jti = crypto.randomUUID();
    const payload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      permissions: user.permissions || [],
      jti,
    };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: '24h',
      secret: process.env.JWT_SECRET || 'itss-pcms-super-secret-key',
    });
    const refreshToken = crypto.randomUUID();

    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: 86400,
      refreshTokenExpiresIn: 604800,
      tokenType: 'Bearer',
    };
  }

  async register(registerDto: any, ipAddress?: string, userAgent?: string) {
    const { email, password, fullName, phone } = registerDto;

    // 1. Kiểm tra email duy nhất
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email này đã được đăng ký. Vui lòng sử dụng email khác hoặc đăng nhập',
      });
    }

    // 2. Hash mật khẩu cost = 12
    const passwordHash = await bcrypt.hash(password, 12);

    // 3. Tạo User với role OWNER
    const user = await this.usersService.createUser({
      email: email.toLowerCase(),
      passwordHash,
      fullName,
      phone: phone || null,
      role: 'OWNER' as any,
      status: AccountStatus.ACTIVE,
      permissions: ['pet:read', 'pet:write'], // Mặc định cho OWNER
      mustChangePassword: false,
    });

    // 4. Tạo token & session
    const tokens = this.generateTokenPair(user);
    const accessTokenHash = crypto.createHash('sha256').update(tokens.accessToken).digest('hex');

    await this.usersService.createSession({
      userId: user._id,
      accessTokenHash,
      refreshToken: tokens.refreshToken,
      role: user.role,
      accessTokenExpireAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      refreshTokenExpireAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: true,
    });

    // 5. Ghi nhật ký kiểm toán (Audit Log)
    const actorInfo = {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
    };
    await this.auditLogsService.createLog({
      performedBy: actorInfo,
      action: AuditAction.REGISTER,
      targetUser: actorInfo,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    // 6. Gửi email chào mừng (Async - OWNER registration không cần tempPass)
    this.mailService
      .sendNotificationEmail(
        user.email,
        user.fullName,
        '🐾 Chào mừng bạn đến với PCMS!',
        `Tài khoản chủ nuôi của bạn đã được tạo thành công. Bạn có thể đăng nhập ngay bây giờ để quản lý thú cưng của mình.`,
        `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/login`,
      )
      .catch(console.error);

    return {
      user: this.formatUserProfile(user),
      tokens,
    };
  }

  async login(
    email: string,
    pass: string,
    deviceInfo?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      // Không tiết lộ sự tồn tại của email
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu không đúng',
      });
    }

    const actorInfo = {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
    };

    // 1. Kiểm tra trạng thái DEACTIVATED
    if (user.status === AccountStatus.DEACTIVATED) {
      await this.auditLogsService.createLog({
        performedBy: actorInfo,
        action: AuditAction.LOGIN_FAILED,
        reason: 'Tài khoản đã bị vô hiệu hóa vĩnh viễn',
        result: 'FAILED',
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      });
      throw new ForbiddenException({
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên',
      });
    }

    // 2. Kiểm tra Brute-force protection & Admin lock
    if (
      user.status === AccountStatus.LOCKED ||
      (user.lockedUntil && user.lockedUntil > new Date())
    ) {
      // Đảm bảo cập nhật trạng thái nếu thời gian khóa đã hết
      if (user.lockedUntil && user.lockedUntil <= new Date()) {
        user.status = AccountStatus.ACTIVE;
        user.lockedUntil = null;
        user.lockedReason = null;
        user.failedAttempts = 0;
        await user.save();
      } else {
        await this.auditLogsService.createLog({
          performedBy: actorInfo,
          action: AuditAction.LOGIN_FAILED,
          reason: user.lockedReason || 'Đăng nhập vào tài khoản đang bị khóa',
          result: 'FAILED',
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
        });

        if (user.lockedReason && user.lockedReason.includes('Brute-force')) {
          throw new HttpException(
            {
              code: 'ACCOUNT_LOCKED_BRUTE_FORCE',
              message:
                'Tài khoản bị khóa tạm thời do nhập sai quá nhiều lần. Vui lòng thử lại sau 30 phút',
            },
            HttpStatus.LOCKED,
          );
        }

        throw new ForbiddenException({
          code: 'ACCOUNT_LOCKED',
          message: user.lockedReason
            ? `Tài khoản đã bị khóa bởi quản trị viên. Lý do: ${user.lockedReason}`
            : 'Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên để biết thêm chi tiết',
        });
      }
    }

    // 3. Xác thực mật khẩu
    const isMatch = await bcrypt.compare(pass, user.passwordHash);
    if (!isMatch) {
      await this.usersService.incrementFailedAttempts(user._id);

      // Ghi audit log đăng nhập thất bại
      await this.auditLogsService.createLog({
        performedBy: actorInfo,
        action: AuditAction.LOGIN_FAILED,
        reason: 'Sai mật khẩu',
        result: 'FAILED',
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      });

      // Nếu sau lần này tài khoản bị khóa luôn
      const updatedUser = await this.usersService.findByEmail(email);
      if (updatedUser && updatedUser.lockedUntil && updatedUser.lockedUntil > new Date()) {
        // Gửi email thông báo khóa tài khoản
        this.mailService
          .sendLockAccountEmail(
            updatedUser.email,
            updatedUser.fullName,
            updatedUser.lockedReason || '',
            updatedUser.lockedUntil,
          )
          .catch(console.error);

        if (updatedUser.lockedReason && updatedUser.lockedReason.includes('Brute-force')) {
          throw new HttpException(
            {
              code: 'ACCOUNT_LOCKED_BRUTE_FORCE',
              message:
                'Tài khoản bị khóa tạm thời do nhập sai quá nhiều lần. Vui lòng thử lại sau 30 phút',
            },
            HttpStatus.LOCKED,
          );
        }

        throw new ForbiddenException({
          code: 'ACCOUNT_LOCKED',
          message: updatedUser.lockedReason
            ? `Tài khoản đã bị khóa bởi quản trị viên. Lý do: ${updatedUser.lockedReason}`
            : 'Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên để biết thêm chi tiết',
        });
      }

      const remaining = 5 - (updatedUser ? updatedUser.failedAttempts : 0);
      throw new UnauthorizedException({
        code: 'WRONG_PASSWORD',
        message: `Sai thông tin mật khẩu. Bạn còn ${remaining} lần thử`,
      });
    }

    // 4. Reset failed attempts khi đăng nhập thành công
    await this.usersService.resetFailedAttempts(user._id);

    // 5. Tạo token & session
    const tokens = this.generateTokenPair(user);
    const accessTokenHash = crypto.createHash('sha256').update(tokens.accessToken).digest('hex');

    await this.usersService.createSession({
      userId: user._id,
      accessTokenHash,
      refreshToken: tokens.refreshToken,
      role: user.role,
      deviceInfo: deviceInfo || userAgent || 'Unknown Device',
      ipAddress: ipAddress || 'Unknown IP',
      accessTokenExpireAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      refreshTokenExpireAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: true,
    });

    // Cập nhật lastLogin
    user.lastLogin = new Date();
    await user.save();

    // 6. Ghi Audit Log thành công
    await this.auditLogsService.createLog({
      performedBy: actorInfo,
      action: AuditAction.LOGIN_SUCCESS,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return {
      user: this.formatUserProfile(user),
      tokens,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async refreshToken(refreshTokenStr: string, ipAddress?: string, userAgent?: string) {
    // 1. Tìm session theo Refresh Token
    const session = await this.usersService.findSessionByRefreshToken(refreshTokenStr);

    // 2. Nếu không tìm thấy session nào khớp với Refresh Token này
    if (!session) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_EXPIRED',
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại',
      });
    }

    // 3. Refresh Token Reuse Detection: Nếu session được tìm thấy nhưng đã ngưng hoạt động (isActive === false)
    // Điều này có nghĩa là Refresh Token này đã từng được sử dụng (đã xoay vòng) nay bị gửi lại -> Nguy cơ bị đánh cắp!
    if (!session.isActive) {
      const userId = session.userId;
      // Thu hồi toàn bộ các phiên hoạt động khác của người dùng này ngay lập tức
      await this.usersService.deactivateAllSessions(userId);

      const user = await this.usersService.findById(userId);
      if (user) {
        await this.auditLogsService.createLog({
          performedBy: {
            id: user._id,
            email: user.email,
            fullName: user.fullName,
          },
          action: AuditAction.KILL_ALL_SESSIONS,
          reason: 'Phát hiện tái sử dụng Refresh Token cũ (Token Reuse Detected)',
          result: 'SUCCESS',
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
        });
      }

      throw new UnauthorizedException({
        code: 'TOKEN_REUSE_DETECTED',
        message:
          'Phát hiện bất thường bảo mật (Tái sử dụng Refresh Token). Toàn bộ phiên đăng nhập của bạn đã bị thu hồi để bảo vệ tài khoản.',
      });
    }

    if (session.refreshTokenExpireAt <= new Date()) {
      session.isActive = false;
      await session.save();
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_EXPIRED',
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại',
      });
    }

    // 4. Kiểm tra xem người dùng vẫn hoạt động
    const user = await this.usersService.findById(session.userId);
    if (!user || user.status !== AccountStatus.ACTIVE) {
      session.isActive = false;
      await session.save();
      throw new ForbiddenException({
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Tài khoản này đã bị khóa hoặc vô hiệu hóa. Vui lòng liên hệ quản trị viên',
      });
    }

    // 5. Deactivate session cũ
    session.isActive = false;
    await session.save();

    // 6. Tạo cặp token mới (Session Rotation)
    const tokens = this.generateTokenPair(user);
    const accessTokenHash = crypto.createHash('sha256').update(tokens.accessToken).digest('hex');

    await this.usersService.createSession({
      userId: user._id,
      accessTokenHash,
      refreshToken: tokens.refreshToken,
      role: user.role,
      deviceInfo: session.deviceInfo || 'Unknown Device',
      ipAddress: ipAddress || session.ipAddress || 'Unknown IP',
      accessTokenExpireAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      refreshTokenExpireAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: true,
    });

    return tokens;
  }

  async logout(token: string, payload: any, ipAddress?: string, userAgent?: string) {
    const remainingTime = Math.max(0, Math.floor((payload.exp * 1000 - Date.now()) / 1000));
    if (remainingTime > 0) {
      await this.redisService.addToBlacklist(token, remainingTime);
    }

    const accessTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await this.usersService.deactivateSession(accessTokenHash);

    const actorInfo = {
      id: new Types.ObjectId(payload.userId),
      email: payload.email,
      fullName: payload.fullName || 'User',
    };

    const dbUser = await this.usersService.findById(actorInfo.id);
    const performedBy = dbUser
      ? {
          id: dbUser._id,
          email: dbUser.email,
          fullName: dbUser.fullName,
        }
      : {
          id: actorInfo.id,
          email: actorInfo.email,
          fullName: actorInfo.fullName,
        };

    await this.auditLogsService.createLog({
      performedBy,
      action: AuditAction.LOGOUT,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return { success: true, message: 'Đăng xuất thành công', timestamp: new Date().toISOString() };
  }

  async logoutAll(token: string, payload: any, ipAddress?: string, userAgent?: string) {
    const userId = new Types.ObjectId(payload.userId);

    // 1. Tìm tất cả các session đang hoạt động của user này
    const activeSessions = await this.usersService.findActiveSessions(userId);

    // 2. Chuyển tất cả thành không hoạt động
    await this.usersService.deactivateAllSessions(userId);

    // 3. Đẩy token hiện tại vào blacklist nếu còn hạn
    const remainingTime = Math.max(0, Math.floor((payload.exp * 1000 - Date.now()) / 1000));
    if (remainingTime > 0) {
      await this.redisService.addToBlacklist(token, remainingTime);
    }

    const dbUser = await this.usersService.findById(userId);
    const performedBy = dbUser
      ? {
          id: dbUser._id,
          email: dbUser.email,
          fullName: dbUser.fullName,
        }
      : {
          id: userId,
          email: payload.email,
          fullName: payload.fullName || 'User',
        };

    // 4. Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy,
      action: AuditAction.LOGOUT_ALL,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return {
      success: true,
      message: `Đã đăng xuất khỏi ${activeSessions.length} thiết bị`,
      data: {
        sessionsRevoked: activeSessions.length,
      },
      timestamp: new Date().toISOString(),
    };
  }

  async changePassword(
    userId: Types.ObjectId,
    changePasswordDto: any,
    payload: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const { currentPassword, newPassword, confirmPassword } = changePasswordDto;

    if (newPassword !== confirmPassword) {
      throw new BadRequestException({
        code: 'PASSWORD_MISMATCH',
        message: 'Mật khẩu xác nhận không khớp',
      });
    }

    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng',
      });
    }

    // Phải xác thực mật khẩu hiện tại TRỪ KHI user.mustChangePassword = true
    if (!user.mustChangePassword) {
      if (!currentPassword) {
        throw new BadRequestException({
          code: 'WRONG_CURRENT_PASSWORD',
          message: 'Mật khẩu hiện tại không đúng',
        });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        throw new BadRequestException({
          code: 'WRONG_CURRENT_PASSWORD',
          message: 'Mật khẩu hiện tại không đúng',
        });
      }
    }

    if (currentPassword && newPassword === currentPassword) {
      throw new BadRequestException({
        code: 'SAME_PASSWORD',
        message: 'Mật khẩu mới không được trùng với mật khẩu hiện tại',
      });
    }

    // Cập nhật mật khẩu mới
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await user.save();

    // Thu hồi toàn bộ các thiết bị khác (chỉ chừa session hiện tại)
    const activeSessions = await this.usersService.findActiveSessions(userId);
    let sessionsRevoked = 0;

    const currentAccessTokenHash = crypto.createHash('sha256').update(payload.token).digest('hex');

    for (const session of activeSessions) {
      if (session.accessTokenHash !== currentAccessTokenHash) {
        session.isActive = false;
        await session.save();
        sessionsRevoked++;
      }
    }

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      action: AuditAction.CHANGE_PASSWORD,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return {
      success: true,
      message: 'Đổi mật khẩu thành công. Toàn bộ thiết bị khác đã được đăng xuất',
      data: {
        sessionsRevoked,
      },
      timestamp: new Date().toISOString(),
    };
  }

  async forgotPassword(email: string, ipAddress?: string, userAgent?: string) {
    const user = await this.usersService.findByEmail(email);

    // Luôn trả về 200 vì lí do bảo mật (không tiết lộ sự tồn tại của email)
    const successMsg = {
      success: true,
      message:
        'Nếu email tồn tại trong hệ thống, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu trong vài phút',
      timestamp: new Date().toISOString(),
    };

    if (!user) {
      return successMsg;
    }

    // Tạo Reset Token (JWT hết hạn sau 30 phút, chứa jti duy nhất)
    const resetJti = crypto.randomUUID();
    const resetToken = this.jwtService.sign(
      {
        sub: user._id.toString(),
        email: user.email,
        jti: resetJti,
      },
      {
        expiresIn: '30m',
        secret: process.env.JWT_SECRET || 'itss-pcms-super-secret-key',
      },
    );

    // Gửi email mật khẩu tạm thời
    this.mailService
      .sendResetPasswordEmail(user.email, user.fullName, resetToken)
      .catch(console.error);

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      action: AuditAction.RESET_PASSWORD,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return successMsg;
  }

  async resetPassword(resetPasswordDto: any, ipAddress?: string, userAgent?: string) {
    const { token, newPassword, confirmPassword } = resetPasswordDto;

    if (newPassword !== confirmPassword) {
      throw new BadRequestException({
        code: 'PASSWORD_MISMATCH',
        message: 'Mật khẩu xác nhận không khớp',
      });
    }

    let payload: any;
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET || 'itss-pcms-super-secret-key',
      });
    } catch (err) {
      throw new BadRequestException({
        code: 'RESET_TOKEN_EXPIRED',
        message: 'Link đặt lại mật khẩu đã hết hạn (30 phút). Vui lòng yêu cầu lại',
      });
    }

    // Kiểm tra xem token này đã bị sử dụng chưa (One-time use)
    const isUsed = await this.redisService.isBlacklisted(`reset:${payload.jti}`);
    if (isUsed) {
      throw new BadRequestException({
        code: 'RESET_TOKEN_ALREADY_USED',
        message: 'Link này đã được sử dụng. Vui lòng yêu cầu link mới',
      });
    }

    const user = await this.usersService.findById(new Types.ObjectId(payload.sub));
    if (!user) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng với ID đã cung cấp',
      });
    }

    // Cập nhật mật khẩu mới + hash
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await user.save();

    // Thu hồi toàn bộ session
    await this.usersService.deactivateAllSessions(user._id);

    // Đánh dấu token này đã được sử dụng
    const remainingTime = Math.max(0, Math.floor((payload.exp * 1000 - Date.now()) / 1000));
    if (remainingTime > 0) {
      await this.redisService.addToBlacklist(`reset:${payload.jti}`, remainingTime);
    }

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      action: AuditAction.RESET_PASSWORD,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return {
      success: true,
      message: 'Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập lại',
      timestamp: new Date().toISOString(),
    };
  }

  async getSessions(userId: Types.ObjectId, currentToken: string) {
    const sessions = await this.usersService.findActiveSessions(userId);
    const currentHash = crypto.createHash('sha256').update(currentToken).digest('hex');

    const formatted = sessions.map(session => ({
      sessionId: session._id,
      deviceInfo: session.deviceInfo || 'Unknown Device',
      ipAddress: session.ipAddress || 'Unknown IP',
      isActive: session.isActive,
      isCurrent: session.accessTokenHash === currentHash,
      createdAt: session.createdAt.toISOString(),
      accessTokenExpireAt: session.accessTokenExpireAt.toISOString(),
      refreshTokenExpireAt: session.refreshTokenExpireAt.toISOString(),
    }));

    return {
      success: true,
      data: {
        sessions: formatted,
        total: formatted.length,
      },
      timestamp: new Date().toISOString(),
    };
  }

  async killSession(
    userId: Types.ObjectId,
    sessionIdStr: string,
    currentToken: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const sessionId = new Types.ObjectId(sessionIdStr);
    const session = await this.usersService.findSessionById(sessionId);

    if (!session) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy phiên đăng nhập',
      });
    }

    // Kiểm tra xem session có phải của user này không
    if (session.userId.toString() !== userId.toString()) {
      throw new ForbiddenException({
        code: 'SESSION_NOT_OWNED',
        message: 'Bạn không có quyền thu hồi phiên đăng nhập này',
      });
    }

    // Kiểm tra có phải session hiện tại hay không
    const currentHash = crypto.createHash('sha256').update(currentToken).digest('hex');
    if (session.accessTokenHash === currentHash) {
      throw new BadRequestException({
        code: 'CANNOT_KILL_CURRENT_SESSION',
        message: 'Không thể kill phiên hiện tại qua endpoint này. Hãy dùng POST /auth/logout',
      });
    }

    session.isActive = false;
    await session.save();

    const user = await this.usersService.findById(userId);
    const performedBy = user
      ? {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
        }
      : {
          id: userId,
          email: 'user@pcms.vn',
          fullName: 'User',
        };

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy,
      action: AuditAction.KILL_SESSION,
      targetUser: performedBy,
      reason: `Kill session ID ${sessionIdStr}`,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return {
      success: true,
      message: 'Phiên đăng nhập đã bị thu hồi thành công',
      timestamp: new Date().toISOString(),
    };
  }

  private formatUserProfile(user: any) {
    return {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      permissions: user.permissions,
      mustChangePassword: user.mustChangePassword,
      isLocked: user.isLocked,
      lockedUntil: user.lockedUntil ? user.lockedUntil.toISOString() : null,
      lockedReason: user.lockedReason,
      lastLogin: user.lastLogin ? user.lastLogin.toISOString() : null,
      createdBy: user.createdBy || null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      photoUrl: user.photoUrl || null,

    };
  }
}
