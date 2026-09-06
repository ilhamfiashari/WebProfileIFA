import { Module } from '@nestjs/common';
import { FeedbackReportsController } from './feedback-reports.controller';
import { FeedbackReportsService } from './feedback-reports.service';

@Module({
  controllers: [FeedbackReportsController],
  providers: [FeedbackReportsService],
})
export class FeedbackReportsModule {}
