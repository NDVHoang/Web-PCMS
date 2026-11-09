import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from '../users/users.module';
import { PcmsRedisModule } from '../redis/redis.module';

@Module({
  imports: [
    UsersModule,
    PcmsRedisModule,
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'itss-pcms-super-secret-key',
      signOptions: { expiresIn: '24h' }, // Token sống 24 giờ
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
