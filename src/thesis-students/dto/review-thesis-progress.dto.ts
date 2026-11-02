import { IsIn, IsOptional, IsString } from 'class-validator';

export const THESIS_PROGRESS_STATUSES = [
  'Menunggu',
  'Disetujui',
  'Perlu Revisi',
] as const;

export class ReviewThesisProgressDto {
  @IsIn(THESIS_PROGRESS_STATUSES)
  status: string;

  @IsOptional()
  @IsString()
  dosenNotes?: string;
}
