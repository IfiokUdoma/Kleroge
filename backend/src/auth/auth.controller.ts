import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto, RefreshTokenDto } from './dto/auth.dto';
import { extractRequestMeta } from './utils/auth.util';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('auth') @Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Throttle({ default: { limit: 5, ttl: 60000 } }) @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request) { return this.authService.register(dto, extractRequestMeta(req)); }
  @Throttle({ default: { limit: 5, ttl: 60000 } }) @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request) { return this.authService.login(dto, extractRequestMeta(req)); }
  @Throttle({ default: { limit: 10, ttl: 60000 } }) @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) { return this.authService.refresh(dto.refreshToken, extractRequestMeta(req)); }
  @HttpCode(HttpStatus.NO_CONTENT) @Post('logout')
  async logout(@Body() dto: RefreshTokenDto) { await this.authService.logout(dto.refreshToken); }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @HttpCode(HttpStatus.NO_CONTENT) @Post('logout-all')
  async logoutAll(@CurrentUser() user: { id: string }) { await this.authService.logoutAllSessions(user.id); }
}
