import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const PERWALIAN_ISSUE_CATEGORIES = [
  'krs',
  'schedule',
  'lecturer',
  'system',
  'administration',
] as const;

export const PERWALIAN_ISSUE_PRIORITIES = ['low', 'medium', 'high'] as const;

// Arrives as multipart/form-data, so every field is a string.
export class CreatePerwalianIssueDto {
  // Overwritten by the service identity; the handler reads the verified
  // identity from the guard's token, never from this field.
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsIn(PERWALIAN_ISSUE_CATEGORIES)
  category: string;

  @IsIn(PERWALIAN_ISSUE_PRIORITIES)
  priority: string;

  @IsString()
  @MinLength(5)
  @MaxLength(120)
  title: string;

  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description: string;
}
