import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { LOCALES } from '../../common/i18n';
import { THESIS_STUDENT_SCHEMES } from './create-thesis-student.dto';

export class CreateThesisStudentRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @Matches(/^\d+$/, { message: 'NIM harus berupa angka' })
  nim: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  // Validated for shape only. By the time this reaches the service it has
  // already been overwritten by the Next.js proxy with the caller's
  // verified Google session email — never trust this field's origin, only
  // its shape. Kept required so a stray direct API caller gets a clean 400
  // instead of a confusing downstream error.
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  thesisTitle: string;

  // The applicant chooses this themselves at registration time; the admin
  // can still correct it afterwards on the resulting ThesisStudent row.
  @IsIn(THESIS_STUDENT_SCHEMES)
  scheme: string;

  // The applicant's UI language, so the approve/reject email matches it.
  @IsOptional()
  @IsIn(LOCALES)
  locale?: string;
}
