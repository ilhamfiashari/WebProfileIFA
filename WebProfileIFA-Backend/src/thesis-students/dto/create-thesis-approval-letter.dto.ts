import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const THESIS_APPROVAL_LETTER_TYPES = ['proposal', 'sidang'] as const;

export class CreateThesisApprovalLetterDto {
  @IsString()
  email: string;

  @IsIn(THESIS_APPROVAL_LETTER_TYPES)
  type: (typeof THESIS_APPROVAL_LETTER_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  submissionNote?: string;
}
