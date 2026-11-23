import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { ALLOWED_UPLOAD_EXTENSIONS } from '../upload-extensions';

export class UpdateUploadRuleDto {
  @IsArray()
  @IsIn(ALLOWED_UPLOAD_EXTENSIONS, { each: true })
  allowedExtensions: string[];

  @IsInt()
  @Min(1)
  @Max(102400)
  maxSizeKb: number;

  @IsInt()
  @Min(1)
  @Max(50)
  maxFiles: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
