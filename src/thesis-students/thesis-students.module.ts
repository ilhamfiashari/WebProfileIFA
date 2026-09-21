import { Module } from '@nestjs/common';
import { ThesisStudentsController } from './thesis-students.controller';
import { ThesisStudentsService } from './thesis-students.service';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { ProgressRevisionsService } from './progress-revisions.service';

@Module({
  controllers: [ThesisStudentsController],
  providers: [
    ThesisStudentsService,
    ThesisNotificationMailer,
    ProgressRevisionsService,
  ],
  exports: [ThesisNotificationMailer, ThesisStudentsService],
})
export class ThesisStudentsModule {}
