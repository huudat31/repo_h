import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Response } from 'express';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto, SaveAddressDto } from './auth.dto';
import { SessionRequest } from './auth.guards';
import { AuthService } from './auth.service';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from './jwt.strategy';
import { RateLimit } from '../security/rate-limit';

function authCookieOptions(maxAgeMs: number): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string, accessMaxAgeMs: number, refreshMaxAgeMs: number) {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, authCookieOptions(accessMaxAgeMs));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, authCookieOptions(refreshMaxAgeMs));
}

function clearAuthCookies(res: Response) {
  const base = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  res.clearCookie(ACCESS_COOKIE_NAME, base);
  res.clearCookie(REFRESH_COOKIE_NAME, base);
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @ApiOperation({ summary: 'Đăng ký tài khoản khách hàng (cấp cookie HttpOnly + JWT)' })
  @Post('register')
  @RateLimit({ name: 'register', addressLimit: 60, subject: (request) => request.body?.email, subjectLimit: 5, windowMs: 60_000 })
  async register(@Body() body: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const issued = await this.authService.register(body);
    setAuthCookies(res, issued.token, issued.refreshToken, issued.accessMaxAgeMs, issued.refreshMaxAgeMs);
    return { user: issued.user, token: issued.token };
  }

  @ApiOperation({ summary: 'Đăng nhập (cấp Access Token 15p & Refresh Token 7 ngày qua HttpOnly Cookie)' })
  @Post('login')
  @RateLimit({ name: 'login', addressLimit: 180, subject: (request) => request.body?.email, subjectLimit: 8, windowMs: 60_000 })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) {
    const issued = await this.authService.login(body);
    setAuthCookies(res, issued.token, issued.refreshToken, issued.accessMaxAgeMs, issued.refreshMaxAgeMs);
    return { user: issued.user, token: issued.token };
  }

  @ApiOperation({ summary: 'Làm mới phiên đăng nhập từ Refresh Token HttpOnly Cookie' })
  @Post('refresh')
  @HttpCode(200)
  @RateLimit({ name: 'refresh', addressLimit: 120, windowMs: 60_000 })
  async refresh(@Req() req: SessionRequest, @Res({ passthrough: true }) res: Response) {
    try {
      const issued = await this.authService.refresh(req.cookies?.[REFRESH_COOKIE_NAME]);
      setAuthCookies(res, issued.token, issued.refreshToken, issued.accessMaxAgeMs, issued.refreshMaxAgeMs);
      return { user: issued.user, token: issued.token };
    } catch (error) {
      clearAuthCookies(res);
      throw error;
    }
  }

  @ApiOperation({ summary: 'Kiểm tra & đồng bộ phiên từ HttpOnly Cookie (trả 200 kể cả khi chưa đăng nhập)' })
  @Get('session')
  async session(@Req() req: SessionRequest, @Res({ passthrough: true }) res: Response) {
    const bearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : undefined;
    const accessToken = req.cookies?.[ACCESS_COOKIE_NAME] || bearer;
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const resolved = await this.authService.resolveSession({ accessToken, refreshToken });
    if (resolved.rotated) {
      setAuthCookies(
        res,
        resolved.rotated.token,
        resolved.rotated.refreshToken,
        resolved.rotated.accessMaxAgeMs,
        resolved.rotated.refreshMaxAgeMs,
      );
    } else if (!resolved.authenticated && (req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME])) {
      clearAuthCookies(res);
    }
    return { authenticated: resolved.authenticated, user: resolved.user };
  }

  @ApiOperation({ summary: 'Đăng xuất, thu hồi Refresh Token phía máy chủ và xóa HttpOnly cookies' })
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: SessionRequest, @Res({ passthrough: true }) res: Response) {
    const bearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : undefined;
    await this.authService.logout({
      accessToken: req.cookies?.[ACCESS_COOKIE_NAME] || bearer,
      refreshToken: req.cookies?.[REFRESH_COOKIE_NAME],
    });
    clearAuthCookies(res);
    return { success: true };
  }

  @ApiOperation({ summary: 'Gửi yêu cầu đặt lại mật khẩu qua email (hiệu lực 15 phút)' })
  @Post('forgot-password')
  @HttpCode(200)
  @RateLimit({ name: 'forgot-password', addressLimit: 30, subject: (request) => request.body?.email, subjectLimit: 3, windowMs: 60_000 })
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  @ApiOperation({ summary: 'Đặt lại mật khẩu mới từ token trong email' })
  @Post('reset-password')
  @HttpCode(200)
  @RateLimit({ name: 'reset-password', addressLimit: 30, windowMs: 60_000 })
  async resetPassword(@Body() body: ResetPasswordDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.resetPassword(body);
    clearAuthCookies(res);
    return result;
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Req() req: SessionRequest) {
    return req.user;
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Post('change-password')
  async changePassword(
    @Req() req: SessionRequest,
    @Body() body: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.changePassword(req.user!.id, body);
    clearAuthCookies(res);
    return result;
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Get('addresses')
  addresses(@Req() req: SessionRequest) {
    return this.authService.listAddresses(req.user!.id);
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Post('addresses')
  addAddress(@Req() req: SessionRequest, @Body() body: SaveAddressDto) {
    return this.authService.saveAddress(req.user!.id, body);
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Patch('addresses/:id')
  updateAddress(@Req() req: SessionRequest, @Param('id') id: string, @Body() body: SaveAddressDto) {
    return this.authService.saveAddress(req.user!.id, body, id);
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @Delete('addresses/:id')
  deleteAddress(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.authService.deleteAddress(req.user!.id, id);
  }
}
