import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RedisService } from '../../redis/redis.service';
import { UsersService } from '../../users/users.service';
import * as crypto from 'crypto';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly redisService: RedisService,
    private readonly usersService: UsersService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Chạy xác thực chuẩn của JWT Strategy trước
    const isValid = await super.canActivate(context);
    if (!isValid) return false;

    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (token) {
      // 1. Kiểm tra Redis Blacklist
      const isBlacklisted = await this.redisService.isBlacklisted(token);
      if (isBlacklisted) {
        throw new UnauthorizedException('Phiên đăng nhập đã bị vô hiệu hóa (Token Blacklisted)');
      }

      // 2. Kiểm tra xem session có hoạt động trong MongoDB không (giúp deactivation tức thì)
      const accessTokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const session = await this.usersService.findSessionByAccessTokenHash(accessTokenHash);
      if (!session || !session.isActive) {
        throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi hoặc không hoạt động');
      }

      // 3. Kiểm tra xem trạng thái tài khoản người dùng có ACTIVE không
      const user = await this.usersService.findById(session.userId);
      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Tài khoản đã bị khóa hoặc vô hiệu hóa');
      }
    }
    return true;
  }

  private extractTokenFromHeader(request: any): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
