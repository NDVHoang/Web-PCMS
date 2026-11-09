import {
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Delete,
  UseGuards,
  Req,
  Res,
  Param,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { LoginDto } from './dto/login.dto';
import { RegisterOwnerDto } from './dto/register-owner.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import type { Request, Response } from 'express';
import { Types } from 'mongoose';

@ApiTags('M1 - Identity & Access Management - Auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() registerDto: RegisterOwnerDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    const result = await this.authService.register(registerDto, ip, ua);

    // Đặt refresh token vào HttpOnly Cookie
    res.cookie('pcms_refresh_token', result.tokens.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 ngày
    });

    return {
      success: true,
      message: 'Đăng ký thành công. Chào mừng bạn đến với PCMS!',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    const result = await this.authService.login(
      loginDto.email,
      loginDto.password,
      loginDto.deviceInfo,
      ip,
      ua,
    );

    // Đặt refresh token vào HttpOnly Cookie
    res.cookie('pcms_refresh_token', result.tokens.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 ngày
    });

    return {
      success: true,
      message: result.mustChangePassword
        ? 'Đăng nhập thành công. Vui lòng đổi mật khẩu ngay'
        : 'Đăng nhập thành công',
      data: {
        user: result.user,
        tokens: result.tokens,
        mustChangePassword: result.mustChangePassword,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Ưu tiên lấy token từ body, nếu không có lấy từ cookie
    const token = refreshTokenDto.refreshToken || req.cookies?.['pcms_refresh_token'];

    if (!token) {
      throw new UnauthorizedException({
        code: 'TOKEN_MISSING',
        message: 'Yêu cầu Refresh Token để tiếp tục',
      });
    }

    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    const tokens = await this.authService.refreshToken(token, ip, ua);

    // Cập nhật HttpOnly Cookie với Refresh Token mới
    res.cookie('pcms_refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return {
      success: true,
      data: tokens,
      timestamp: new Date().toISOString(),
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      throw new UnauthorizedException('Không tìm thấy token đăng nhập');
    }

    const payload = req.user as any;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const result = await this.authService.logout(token, payload, ip, ua);

    // Xóa cookie refresh token
    res.clearCookie('pcms_refresh_token', {
      path: '/api/v1/auth',
    });

    return result;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      throw new UnauthorizedException('Không tìm thấy token đăng nhập');
    }

    const payload = req.user as any;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const result = await this.authService.logoutAll(token, payload, ip, ua);

    // Xóa cookie refresh token
    res.clearCookie('pcms_refresh_token', {
      path: '/api/v1/auth',
    });

    return result;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('change-password')
  async changePassword(@Req() req: Request, @Body() changePasswordDto: ChangePasswordDto) {
    const payload = req.user as any;
    const token = req.headers.authorization?.split(' ')[1];
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    return this.authService.changePassword(
      new Types.ObjectId(payload.userId),
      changePasswordDto,
      { ...payload, token },
      ip,
      ua,
    );
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto, @Req() req: Request) {
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    return this.authService.forgotPassword(forgotPasswordDto.email, ip, ua);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto, @Req() req: Request) {
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    return this.authService.resetPassword(resetPasswordDto, ip, ua);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  async getSessions(@Req() req: Request) {
    const payload = req.user as any;
    const token = req.headers.authorization?.split(' ')[1] || '';
    return this.authService.getSessions(new Types.ObjectId(payload.userId), token);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:sessionId')
  async killSession(@Req() req: Request, @Param('sessionId') sessionId: string) {
    const payload = req.user as any;
    const token = req.headers.authorization?.split(' ')[1] || '';
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    return this.authService.killSession(
      new Types.ObjectId(payload.userId),
      sessionId,
      token,
      ip,
      ua,
    );
  }
}
