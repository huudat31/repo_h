import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ChangePasswordDto, LoginDto, RegisterDto, SaveAddressDto } from './auth.dto';
import { SessionRequest } from './auth.guards';
import { AuthService } from './auth.service';
import { RateLimit } from '../security/rate-limit';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @RateLimit({ name: 'register', addressLimit: 60, subject: (request) => request.body?.email, subjectLimit: 5, windowMs: 60_000 })
  register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }

  @Post('login')
  @RateLimit({ name: 'login', addressLimit: 180, subject: (request) => request.body?.email, subjectLimit: 8, windowMs: 60_000 })
  login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Req() req: SessionRequest) {
    return req.user;
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('change-password')
  changePassword(@Req() req: SessionRequest, @Body() body: ChangePasswordDto) {
    return this.authService.changePassword(req.user!.id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('addresses')
  addresses(@Req() req: SessionRequest) {
    return this.authService.listAddresses(req.user!.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('addresses')
  addAddress(@Req() req: SessionRequest, @Body() body: SaveAddressDto) {
    return this.authService.saveAddress(req.user!.id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('addresses/:id')
  updateAddress(@Req() req: SessionRequest, @Param('id') id: string, @Body() body: SaveAddressDto) {
    return this.authService.saveAddress(req.user!.id, body, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('addresses/:id')
  deleteAddress(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.authService.deleteAddress(req.user!.id, id);
  }
}
