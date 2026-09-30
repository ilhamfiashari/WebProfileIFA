import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const THESIS_LOGBOOK_STATUSES = ['Disetujui', 'Perlu Revisi'] as const;

export class ReviewThesisLogbookDto {
  @IsIn(THESIS_LOGBOOK_STATUSES)
  status: (typeof THESIS_LOGBOOK_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string;
}
