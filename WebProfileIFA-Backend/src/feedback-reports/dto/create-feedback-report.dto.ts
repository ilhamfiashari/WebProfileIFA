import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const FEEDBACK_REPORT_TYPES = ['Saran Fitur', 'Bug'] as const;

export class CreateFeedbackReportDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsIn(FEEDBACK_REPORT_TYPES)
  type: string;

  @IsString()
  @MaxLength(2000)
  message: string;
}
