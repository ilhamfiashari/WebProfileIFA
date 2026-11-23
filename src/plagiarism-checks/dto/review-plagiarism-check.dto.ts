import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const PLAGIARISM_REVIEW_STATUSES = [
  'Menunggu',
  'Disetujui',
  'Perlu Revisi',
] as const;

export class ReviewPlagiarismCheckDto {
  @IsIn(PLAGIARISM_REVIEW_STATUSES)
  status: (typeof PLAGIARISM_REVIEW_STATUSES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  similarityPercent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  dosenNotes?: string;
}
