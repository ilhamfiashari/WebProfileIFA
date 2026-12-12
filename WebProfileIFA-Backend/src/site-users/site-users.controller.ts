import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SiteUserLoginDto } from './dto/site-user-login.dto';
import { SiteUserLogoutDto } from './dto/site-user-logout.dto';
import { SiteUsersService } from './site-users.service';
import { StudentSelfService } from '../user-account/service-identity';

@Controller('site-users')
export class SiteUsersController {
  constructor(private readonly service: SiteUsersService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('login')
  login(@Req() request: Request, @Body() dto: SiteUserLoginDto) {
    return this.service.recordLogin({
      idToken: dto.idToken,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Post('logout')
  logout(@Body() dto: SiteUserLogoutDto) {
    return this.service.recordLogout(dto.email);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  list() {
    return this.service.list();
  }

  @UseGuards(JwtAuthGuard)
  @Get('security-overview')
  securityOverview() {
    return this.service.securityOverview();
  }

  @UseGuards(JwtAuthGuard)
  @Post('sessions/:id/revoke')
  revokeSession(@Param('id') id: string) {
    return this.service.revokeSession(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('summary')
  summary() {
    return this.service.summary();
  }
}
