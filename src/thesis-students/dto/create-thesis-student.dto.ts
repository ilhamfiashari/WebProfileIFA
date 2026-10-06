import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export const THESIS_STUDENT_STATUSES = [
  'Berjalan',
  'Selesai',
  'Berhenti',
] as const;

export const THESIS_STUDENT_SCHEMES = [
  'Reguler',
  'Capstone',
  'Teknologi Tepat Guna',
] as const;

export class CreateThesisStudentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @Matches(/^\d+$/, { message: 'NIM harus berupa angka' })
  nim: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  thesisTitle?: string;

  @IsOptional()
  @IsIn(THESIS_STUDENT_SCHEMES)
  scheme?: string;

  @IsOptional()
  @IsIn(THESIS_STUDENT_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  proposalSeminarDone?: boolean;

  // Empty string is a valid value here — it's how the admin form clears a
  // previously-set date (distinct from `undefined`, which means "don't
  // touch this field" on update). See ThesisStudentsService.update().
  @IsOptional()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/)
  proposalSeminarDate?: string;

  @IsOptional()
  @IsBoolean()
  finalExamDone?: boolean;

  @IsOptional()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/)
  finalExamDate?: string;
}
