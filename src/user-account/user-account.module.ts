import { Module } from '@nestjs/common';
import {
  UserAccountAdminController,
  UserAccountController,
} from './user-account.controller';
import { ActiveSessionGuard } from './active-session.guard';
import { UserAccountMailer } from './user-account-mailer';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import { UserServiceGuard } from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { UserSettingsService } from './user-settings.service';

@Module({
  controllers: [UserAccountController, UserAccountAdminController],
  providers: [
    UserServiceGuard,
    ActiveSessionGuard,
    UserAccountMailer,
    UserSessionsService,
    UserActivityService,
    UserMfaService,
    UserSettingsService,
  ],
  exports: [UserSessionsService],
})
export class UserAccountModule {}
