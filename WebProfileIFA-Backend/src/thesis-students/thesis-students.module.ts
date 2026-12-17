import { Module } from '@nestjs/common';
import { ThesisStudentsController } from './thesis-students.controller';
import { ThesisStudentsService } from './thesis-students.service';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { ProgressRevisionsService } from './progress-revisions.service';
import { ThesisLogbooksService } from './thesis-logbooks.service';
import { ThesisLogbookPdfService } from './thesis-logbook-pdf.service';
import { ThesisApprovalLettersService } from './thesis-approval-letters.service';
import { ThesisApprovalLetterPdfService } from './thesis-approval-letter-pdf.service';
import { ThesisKanbanController } from './thesis-kanban.controller';
import { ThesisKanbanService } from './thesis-kanban.service';

@Module({
  controllers: [ThesisStudentsController, ThesisKanbanController],
  providers: [
    ThesisStudentsService,
    ThesisNotificationMailer,
    ProgressRevisionsService,
    ThesisLogbooksService,
    ThesisLogbookPdfService,
    ThesisApprovalLettersService,
    ThesisApprovalLetterPdfService,
    ThesisKanbanService,
  ],
  exports: [
    ThesisNotificationMailer,
    ThesisStudentsService,
    ThesisLogbookPdfService,
    ThesisKanbanService,
  ],
})
export class ThesisStudentsModule {}
