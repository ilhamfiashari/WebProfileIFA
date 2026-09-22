import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActiveSessionGuard, SessionPolicy } from './active-session.guard';
import { AdminResetMfaDto } from './dto/admin-reset-mfa.dto';
import { CreateUserSessionDto } from './dto/create-user-session.dto';
import { RequestAccountDeletionDto } from './dto/request-account-deletion.dto';
import { SetMfaMethodDto } from './dto/set-mfa-method.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { WebAuthnResponseDto } from './dto/webauthn-response.dto';
import { UserMfaService } from './user-mfa.service';
import {
  CurrentServiceUser,
  UserServiceGuard,
  type ServiceUser,
} from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { UserSettingsService } from './user-settings.service';

// Everything below is called only by the Next.js server, with a signed
// per-request token naming the visitor (see UserServiceGuard). The email is
// never taken from a body or query string here, so there is no parameter a
// caller could swap to reach another account's settings.
@UseGuards(UserServiceGuard, ActiveSessionGuard)
@Controller('user-account')
export class UserAccountController {
  constructor(
    private readonly sessions: UserSessionsService,
    private readonly mfa: UserMfaService,
    private readonly settings: UserSettingsService,
  ) {}

  // ---- sessions ----------------------------------------------------------

  // Login itself goes through here, and students on the campus network share
  // one public IP, so this is a flood guard, not a brute-force defence.
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @SessionPolicy('none')
  @Post('sessions')
  createSession(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: CreateUserSessionDto,
    @Req() request: Request,
  ) {
    return this.sessions.createSession(user.email, {
      userAgent: dto.userAgent,
      ipAddress: request.ip,
    });
  }

  // Hit by every cache-missing server render; authenticated by the signed
  // token, and a per-IP limit would just be one shared 127.0.0.1 bucket.
  @SkipThrottle()
  @SessionPolicy('none')
  @Post('sessions/check')
  checkSession(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.check(user.sid, user.email);
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @SessionPolicy('any')
  @Post('sessions/end')
  endSession(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.end(user.email, user.sid);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('sessions')
  listSessions(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.list(user.email, user.sid);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('sessions/revoke-others')
  revokeOtherSessions(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.revokeOthers(user.email, user.sid);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Delete('sessions/:id')
  revokeSession(
    @CurrentServiceUser() user: ServiceUser,
    @Param('id') id: string,
  ) {
    return this.sessions.revoke(user.email, id);
  }

  // ---- settings & preferences -------------------------------------------

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('settings')
  getSettings(@CurrentServiceUser() user: ServiceUser) {
    return this.settings.getSettings(user.email, user.sid);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Patch('preferences')
  updatePreferences(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.settings.updatePreferences(user.email, dto);
  }

  // ---- MFA: email OTP ------------------------------------------------------

  // The per-IP limits on the MFA prompt endpoints are deliberately loose (NAT:
  // many students, one IP). The real limits are per session — 5 wrong guesses,
  // 5 sends, a 60-second resend cooldown — and can't be shared or dodged.
  @Throttle({ default: { limit: 40, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/otp/send')
  sendOtp(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.sendOtp(user.sid, user.email);
  }

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/otp/verify')
  verifyOtp(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: VerifyOtpDto,
  ) {
    return this.mfa.verifyOtp(user.sid, user.email, dto.code);
  }

  // ---- MFA: passkeys -------------------------------------------------------

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/passkey/authentication-options')
  passkeyAuthenticationOptions(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.passkeyAuthenticationOptions(user.sid, user.email);
  }

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/passkey/authentication-verify')
  passkeyAuthenticationVerify(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: WebAuthnResponseDto,
  ) {
    return this.mfa.passkeyAuthenticationVerify(
      user.sid,
      user.email,
      dto.response,
    );
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-options')
  passkeyRegistrationOptions(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.passkeyRegistrationOptions(user.sid, user.email);
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-verify')
  passkeyRegistrationVerify(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: WebAuthnResponseDto,
  ) {
    return this.mfa.passkeyRegistrationVerify(
      user.sid,
      user.email,
      dto.response,
      dto.deviceName,
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('mfa/passkeys/:id')
  deletePasskey(
    @CurrentServiceUser() user: ServiceUser,
    @Param('id') id: string,
  ) {
    return this.mfa.deletePasskey(user.sid, user.email, id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Put('mfa/method')
  setMfaMethod(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: SetMfaMethodDto,
  ) {
    return this.mfa.setMethod(user.sid, user.email, dto.method);
  }

  // ---- account deletion -------------------------------------

  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @Post('deletion-request')
  requestDeletion(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: RequestAccountDeletionDto,
  ) {
    return this.settings.requestDeletion(user.email, dto.reason);
  }

  @Throttle({ default: { limit: 10, ttl: 60 * 60_000 } })
  @Delete('deletion-request')
  cancelDeletion(@CurrentServiceUser() user: ServiceUser) {
    return this.settings.cancelDeletion(user.email);
  }
}

// Owner-only, behind the same JWT guard as every other admin endpoint.
@UseGuards(JwtAuthGuard)
@Controller('user-account/admin')
export class UserAccountAdminController {
  constructor(
    private readonly mfa: UserMfaService,
    private readonly settings: UserSettingsService,
  ) {}

  @Get('deletion-requests')
  listDeletionRequests(@Query('status') status?: string) {
    return this.settings.listDeletionRequests(status);
  }

  @Post('deletion-requests/:id/process')
  processDeletionRequest(@Param('id') id: string) {
    return this.settings.markDeletionProcessed(id);
  }

  // Lets the admin panel show what it's about to reset (method, passkey
  // count) before the confirm dialog, and confirm the outcome after.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('mfa-state')
  getMfaState(@Query('email') email: string) {
    return this.mfa.getState((email || '').trim().toLowerCase());
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('mfa-reset')
  resetMfa(@Body() dto: AdminResetMfaDto) {
    return this.mfa.adminReset(dto.email.trim().toLowerCase());
  }
}
