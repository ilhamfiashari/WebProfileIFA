import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const THESIS_APPROVAL_LETTER_REVIEW_STATUSES = [
  'Disetujui',
  'Perlu Revisi',
] as const;

export class ReviewThesisApprovalLetterDto {
  @IsIn(THESIS_APPROVAL_LETTER_REVIEW_STATUSES)
  status: (typeof THESIS_APPROVAL_LETTER_REVIEW_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string;
}
