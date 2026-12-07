import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Types } from 'mongoose';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      // Lấy token từ header Authorization: Bearer <token>
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // Bí mật JWT (Thực tế nên lấy từ ConfigModule / .env)
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Hàm này tự động chạy sau khi token được verify thành công
  async validate(payload: any) {
    if (!payload.sub || !Types.ObjectId.isValid(payload.sub)) {
      throw new UnauthorizedException('Phiên làm việc đã hết hạn hoặc không hợp lệ (ID sai định dạng)');
    }
    // Trả về object này, NestJS sẽ tự động gán nó vào request.user
    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      exp: payload.exp,
      iat: payload.iat,
    };
  }
}
