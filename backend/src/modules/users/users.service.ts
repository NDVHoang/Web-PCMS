import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument, UserRole, AccountStatus } from './schemas/user.schema';
import { Session, SessionDocument } from './schemas/session.schema';
import { MailService } from '../mail/mail.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction } from './schemas/audit-log.schema';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Session.name) private readonly sessionModel: Model<SessionDocument>,
    private readonly mailService: MailService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  // Danh sách quyền mặc định của các Role
  private getDefaultPermissions(role: UserRole): string[] {
    switch (role) {
      case UserRole.STAFF:
        return [
          'pet:read',
          'appointment:read',
          'appointment:manage',
          'boarding:read',
          'boarding:manage',
        ];
      case UserRole.DOCTOR:
        return [
          'pet:read',
          'medical:read',
          'medical:write',
          'medical:finalize',
          'prescription:read',
          'prescription:write',
          'prescription:sign',
        ];
      case UserRole.ADMIN:
        return [
          'pet:read',
          'pet:write',
          'pet:delete',
          'medical:read',
          'medical:write',
          'medical:finalize',
          'prescription:read',
          'prescription:write',
          'prescription:sign',
          'appointment:read',
          'appointment:write',
          'appointment:manage',
          'boarding:read',
          'boarding:manage',
          'inventory:read',
          'inventory:write',
          'user:read',
          'user:write',
          'user:manage',
          'audit:read',
          'report:read',
          'billing:read',
          'billing:write',
        ];
      default:
        return ['pet:read'];
    }
  }

  // Helper tạo mật khẩu tạm thời ngẫu nhiên 12 ký tự mạnh
  private generateTemporaryPassword(): string {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const digits = '0123456789';
    const special = '!@#$%^&*';

    const getRandomChar = (str: string) => str.charAt(Math.floor(Math.random() * str.length));

    // Bảo đảm có đủ 4 loại ký tự
    let password =
      getRandomChar(uppercase) +
      getRandomChar(lowercase) +
      getRandomChar(digits) +
      getRandomChar(special);

    const allChars = uppercase + lowercase + digits + special;
    for (let i = 0; i < 8; i++) {
      password += getRandomChar(allChars);
    }

    // Shuffle mật khẩu
    return password
      .split('')
      .sort(() => 0.5 - Math.random())
      .join('');
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: Types.ObjectId): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async createUser(userData: Partial<User>): Promise<UserDocument> {
    const newUser = new this.userModel(userData);
    return newUser.save();
  }

  async incrementFailedAttempts(userId: Types.ObjectId): Promise<void> {
    const user = await this.userModel.findById(userId);
    if (!user) return;

    user.failedAttempts += 1;
    if (user.failedAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 phút
      user.lockedReason = 'Đăng nhập sai quá 5 lần (Brute-force protection)';
      user.status = AccountStatus.LOCKED;
    }
    await user.save();
  }

  async resetFailedAttempts(userId: Types.ObjectId): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      $set: {
        failedAttempts: 0,
        lockedUntil: null,
        lockedReason: null,
        status: AccountStatus.ACTIVE,
      },
    });
  }

  // === SESSION ACTIONS ===
  async createSession(sessionData: Partial<Session>): Promise<SessionDocument> {
    const session = new this.sessionModel(sessionData);
    return session.save();
  }

  async findSessionByRefreshToken(refreshToken: string): Promise<SessionDocument | null> {
    return this.sessionModel.findOne({ refreshToken }).exec();
  }

  async findSessionByAccessTokenHash(accessTokenHash: string): Promise<SessionDocument | null> {
    return this.sessionModel.findOne({ accessTokenHash }).exec();
  }

  async findSessionById(sessionId: Types.ObjectId): Promise<SessionDocument | null> {
    return this.sessionModel.findById(sessionId).exec();
  }

  async findActiveSessions(userId: Types.ObjectId): Promise<SessionDocument[]> {
    return this.sessionModel.find({ userId, isActive: true }).exec();
  }

  async deactivateSession(accessTokenHash: string): Promise<void> {
    await this.sessionModel.updateOne({ accessTokenHash }, { $set: { isActive: false } });
  }

  async deactivateAllSessions(userId: Types.ObjectId): Promise<void> {
    await this.sessionModel.updateMany({ userId, isActive: true }, { $set: { isActive: false } });
  }

  // === ADMIN CRUD ACTIONS ===
  async createUserByAdmin(
    createDto: any,
    performedByAdmin: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const { email, fullName, phone, role, permissions } = createDto;

    // Check trùng email
    const existing = await this.findByEmail(email);
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email này đã được đăng ký. Vui lòng sử dụng email khác',
      });
    }

    // Tạo mật khẩu tạm thời ngẫu nhiên mạnh
    const tempPass = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(tempPass, 12);

    // Quyền hạn mặc định + bổ sung
    const defaultPerms = this.getDefaultPermissions(role);
    const finalPerms = Array.from(new Set([...defaultPerms, ...(permissions || [])]));

    const user = new this.userModel({
      email: email.toLowerCase(),
      passwordHash,
      fullName,
      phone: phone || null,
      role,
      status: AccountStatus.ACTIVE,
      permissions: finalPerms,
      mustChangePassword: true,
      createdBy: performedByAdmin.id,
    });

    await user.save();

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: performedByAdmin.id,
        email: performedByAdmin.email,
        fullName: performedByAdmin.fullName,
      },
      action: AuditAction.CREATE_USER,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      newValue: {
        role,
        status: user.status,
        permissions: finalPerms,
      },
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    // Gửi email mật khẩu tạm thời (Async)
    this.mailService
      .sendTemporaryPasswordEmail(user.email, user.fullName, tempPass)
      .catch(console.error);

    return this.formatUserProfile(user);
  }

  async listUsers(query: {
    page?: number;
    limit?: number;
    role?: UserRole;
    status?: AccountStatus;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const filter: any = {};

    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ fullName: regex }, { email: regex }];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    const items = users.map(user => ({
      _id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      photoUrl: user.photoUrl || null,
      phone: user.phone,
      role: user.role,
      permissions: user.permissions || [],
      status: user.status,
      isLocked: user.isLocked,
      lastLogin: user.lastLogin ? user.lastLogin.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async getUserProfileById(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng với ID đã cung cấp',
      });
    }
    return this.formatUserProfile(user);
  }

  async updateUserByAdmin(
    userIdStr: string,
    updateDto: any,
    performedByAdmin: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const userId = new Types.ObjectId(userIdStr);
    const user = await this.userModel.findById(userId);

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng với ID đã cung cấp',
      });
    }

    // Ràng buộc business: Không thể thay đổi role của tài khoản OWNER
    if (updateDto.role && user.role === UserRole.OWNER) {
      throw new BadRequestException({
        code: 'CANNOT_CHANGE_OWNER_ROLE',
        message: 'Không thể thay đổi role của tài khoản chủ nuôi',
      });
    }

    // Admin không thể tự hạ cấp chính mình
    if (
      updateDto.role &&
      user._id.toString() === performedByAdmin.id.toString() &&
      updateDto.role !== UserRole.ADMIN
    ) {
      throw new BadRequestException({
        code: 'CANNOT_DEMOTE_SELF',
        message: 'Admin không thể tự hạ cấp tài khoản của mình để tránh mất quyền quản trị',
      });
    }

    const oldValue = {
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      permissions: user.permissions,
    };

    if (updateDto.fullName !== undefined) user.fullName = updateDto.fullName;
    if (updateDto.phone !== undefined) user.phone = updateDto.phone || null;

    // Nếu thay đổi role, tính lại permissions mặc định
    if (updateDto.role && updateDto.role !== user.role) {
      user.role = updateDto.role;
      const newDefault = this.getDefaultPermissions(updateDto.role);
      user.permissions = Array.from(new Set([...newDefault, ...(updateDto.permissions || [])]));
    } else if (updateDto.permissions !== undefined) {
      user.permissions = updateDto.permissions;
    }

    await user.save();

    const newValue = {
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      permissions: user.permissions,
    };

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: performedByAdmin.id,
        email: performedByAdmin.email,
        fullName: performedByAdmin.fullName,
      },
      action: AuditAction.UPDATE_USER,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      oldValue,
      newValue,
      reason: updateDto.reason || null,
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    return this.formatUserProfile(user);
  }

  async updateStatus(
    userIdStr: string,
    dto: UpdateUserStatusDto,
    performedByAdmin: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const userId = new Types.ObjectId(userIdStr);

    // Ràng buộc business: Admin không thể tự cập nhật chính mình
    if (userIdStr === performedByAdmin.id.toString()) {
      throw new BadRequestException({
        code: 'CANNOT_MODERATE_SELF',
        message: 'Admin không thể tự cập nhật trạng thái tài khoản của mình',
      });
    }

    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng với ID đã cung cấp',
      });
    }

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Không thể thay đổi trạng thái tài khoản của Admin khác',
      });
    }

    const currentStatus = user.status;
    const targetStatus = dto.status;

    // State Machine validation
    if (currentStatus === targetStatus && targetStatus !== AccountStatus.LOCKED) {
      throw new UnprocessableEntityException({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Tài khoản đã ở trạng thái ${targetStatus}`,
      });
    }

    if (currentStatus === AccountStatus.DEACTIVATED && targetStatus === AccountStatus.LOCKED) {
      throw new UnprocessableEntityException({
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Không thể khóa tài khoản đã bị vô hiệu hóa (DEACTIVATED)',
      });
    }

    const oldValue = { status: user.status };
    let sessionsRevoked = 0;

    if (targetStatus === AccountStatus.LOCKED) {
      const lockDurationDays = dto.lockDurationDays || 7;
      const lockUntilDate = new Date(Date.now() + lockDurationDays * 24 * 60 * 60 * 1000);

      user.status = AccountStatus.LOCKED;
      user.lockedUntil = lockUntilDate;
      user.lockedReason = dto.reason;
      await user.save();

      // Revoke sessions
      const activeSessions = await this.findActiveSessions(userId);
      await this.deactivateAllSessions(userId);
      sessionsRevoked = activeSessions.length;

      // Audit Log
      await this.auditLogsService.createLog({
        performedBy: {
          id: performedByAdmin.id,
          email: performedByAdmin.email,
          fullName: performedByAdmin.fullName,
        },
        action: AuditAction.LOCK_ACCOUNT,
        targetUser: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
        },
        oldValue,
        newValue: {
          status: user.status,
          lockedUntil: user.lockedUntil,
          lockedReason: user.lockedReason,
        },
        reason: dto.reason,
        result: 'SUCCESS',
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      });

      // Email warning
      this.mailService
        .sendLockAccountEmail(user.email, user.fullName, dto.reason, lockUntilDate)
        .catch(console.error);
    } else if (targetStatus === AccountStatus.ACTIVE) {
      user.status = AccountStatus.ACTIVE;
      user.lockedUntil = null;
      user.lockedReason = null;
      user.failedAttempts = 0;
      await user.save();

      // Audit Log
      await this.auditLogsService.createLog({
        performedBy: {
          id: performedByAdmin.id,
          email: performedByAdmin.email,
          fullName: performedByAdmin.fullName,
        },
        action: AuditAction.UNLOCK_ACCOUNT,
        targetUser: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
        },
        oldValue,
        newValue: { status: user.status },
        reason: dto.reason,
        result: 'SUCCESS',
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      });

      // Email notification
      this.mailService.sendUnlockAccountEmail(user.email, user.fullName).catch(console.error);
    } else if (targetStatus === AccountStatus.DEACTIVATED) {
      user.status = AccountStatus.DEACTIVATED;
      await user.save();

      // Revoke all sessions
      await this.deactivateAllSessions(userId);

      // Audit Log
      await this.auditLogsService.createLog({
        performedBy: {
          id: performedByAdmin.id,
          email: performedByAdmin.email,
          fullName: performedByAdmin.fullName,
        },
        action: AuditAction.DEACTIVATE_ACCOUNT,
        targetUser: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
        },
        oldValue,
        newValue: { status: user.status },
        reason: dto.reason,
        result: 'SUCCESS',
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      });
    }

    return {
      user: this.formatUserProfile(user),
      sessionsRevoked,
    };
  }

  async adminResetPassword(
    userIdStr: string,
    resetDto: any,
    performedByAdmin: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const userId = new Types.ObjectId(userIdStr);
    const user = await this.userModel.findById(userId);

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng với ID đã cung cấp',
      });
    }

    const tempPass = this.generateTemporaryPassword();
    user.passwordHash = await bcrypt.hash(tempPass, 12);
    user.mustChangePassword = true;
    await user.save();

    // Thu hồi tất cả các phiên hiện tại
    const activeSessions = await this.findActiveSessions(userId);
    await this.deactivateAllSessions(userId);

    // Ghi Audit Log
    await this.auditLogsService.createLog({
      performedBy: {
        id: performedByAdmin.id,
        email: performedByAdmin.email,
        fullName: performedByAdmin.fullName,
      },
      action: AuditAction.RESET_PASSWORD,
      targetUser: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
      reason: resetDto?.reason || 'Admin reset password',
      result: 'SUCCESS',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    });

    // Gửi email mật khẩu tạm thời mới
    this.mailService
      .sendTemporaryPasswordEmail(user.email, user.fullName, tempPass)
      .catch(console.error);

    return {
      sessionsRevoked: activeSessions.length,
    };
  }

  // === SELF UPDATE ===
  async updateProfile(userId: Types.ObjectId, updateProfileDto: any) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy người dùng',
      });
    }

    if (updateProfileDto.fullName !== undefined) user.fullName = updateProfileDto.fullName;
    if (updateProfileDto.phone !== undefined) user.phone = updateProfileDto.phone || null;

    await user.save();
    return this.formatUserProfile(user);
  }

  private formatUserProfile(user: any) {
    return {
      _id: user._id.toString(),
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
