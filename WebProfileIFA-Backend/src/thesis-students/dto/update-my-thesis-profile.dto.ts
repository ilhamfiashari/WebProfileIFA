import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

// Deliberately narrow: only fields a student may change about themselves.
// NIM, email, scheme, status, order, and milestone dates stay admin-only —
// see UpdateThesisStudentDto for the full admin-facing set.
export class UpdateMyThesisProfileDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  thesisTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}
