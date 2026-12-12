import { IsObject } from 'class-validator';

export class SaveTranslationDto {
  /** field name -> translated text; empty strings clear a field */
  @IsObject()
  fields: Record<string, unknown>;
}
