import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SecurityAlertsModule } from '../security-alerts/security-alerts.module';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import { AdminActivityService } from './admin-activity.service';
import { AdminMfaService } from './admin-mfa.service';
import { AdminSecurityController } from './admin-security.controller';
import { AdminSessionsService } from './admin-sessions.service';
import { JwtMfaStrategy } from './jwt-mfa.strategy';

@Module({
  imports: [PassportModule, SecurityAlertsModule],
  controllers: [AdminSecurityController],
  providers: [
    AdminSessionsService,
    AdminActivityService,
    AdminMfaService,
    JwtMfaStrategy,
    UserAccountMailer,
  ],
  exports: [AdminSessionsService, AdminActivityService, AdminMfaService],
})
export class AdminSecurityModule {}
