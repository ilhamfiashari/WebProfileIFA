import { Module } from '@nestjs/common';
import { ThesisStudentsController } from './thesis-students.controller';
import { ThesisStudentsService } from './thesis-students.service';
import { ThesisNotificationMailer } from './thesis-notification-mailer';

@Module({
  controllers: [ThesisStudentsController],
  providers: [ThesisStudentsService, ThesisNotificationMailer],
  exports: [ThesisNotificationMailer, ThesisStudentsService],
})
export class ThesisStudentsModule {}
