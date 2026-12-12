import { IsIn } from 'class-validator';

export const FEEDBACK_REPORT_STATUSES = [
  'Baru',
  'Ditinjau',
  'Selesai',
] as const;

export class UpdateFeedbackReportDto {
  @IsIn(FEEDBACK_REPORT_STATUSES)
  status: string;
}
