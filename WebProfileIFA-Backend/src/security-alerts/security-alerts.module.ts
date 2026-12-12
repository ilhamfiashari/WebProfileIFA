import { Module } from '@nestjs/common';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import { SecurityAlertService } from './security-alert.service';

// Deliberately depends on nothing but Prisma (global) and the plain mailer, so
// both activity services can import it without a module cycle.
@Module({
  providers: [SecurityAlertService, UserAccountMailer],
  exports: [SecurityAlertService],
})
export class SecurityAlertsModule {}
