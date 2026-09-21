import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const ANNOUNCEMENT_AUDIENCES = ['all', 'selected'] as const;
export const MAX_SELECTED_RECIPIENTS = 500;

export class CreateAnnouncementDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body: string;

  @IsOptional()
  @IsBoolean()
  urgent?: boolean;

  @IsIn(ANNOUNCEMENT_AUDIENCES)
  audience: (typeof ANNOUNCEMENT_AUDIENCES)[number];

  /** Required when audience is "selected"; ignored for "all". */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_SELECTED_RECIPIENTS)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  studentIds?: string[];
}
