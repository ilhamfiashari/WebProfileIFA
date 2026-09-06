import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

// Only the standard thesis chapters — progress percentage is derived
// directly from this list (Bab I = 20% ... Bab V = 100%), so a category
// outside it would never map to a meaningful percentage.
export const THESIS_DOCUMENT_CATEGORIES = [
  'Bab I - Pendahuluan',
  'Bab II - Tinjauan Pustaka',
  'Bab III - Metodologi',
  'Bab IV - Hasil dan Pembahasan',
  'Bab V - Penutup',
] as const;

export class CreateThesisDocumentDto {
  @IsEmail()
  email: string;

  @IsIn(THESIS_DOCUMENT_CATEGORIES)
  category: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  driveLink: string;

  // Ties this document to the bimbingan session it was submitted with, so
  // progress percentage can require the *session* to be approved before
  // the chapter counts — not just that a link was attached.
  @IsOptional()
  @IsString()
  progressId?: string;
}
