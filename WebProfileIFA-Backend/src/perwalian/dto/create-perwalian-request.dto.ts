import { IsEmail, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { LOCALES } from '../../common/i18n';

export class CreatePerwalianRequestDto {
  // Overwritten by the Next.js BFF with the signed-in user's email. This is
  // only validated here so direct malformed requests get a clear response.
  @IsEmail()
  email: string;

  @IsInt()
  @Min(2014)
  @Max(2100)
  angkatan: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(200)
  sks?: number;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: string;
}
