import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class MediaQueryDto {
  @IsOptional()
  @IsIn(['image', 'document', 'drive'])
  type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  ext?: string;

  @IsOptional()
  @IsIn(['today', '7d', '30d', '365d'])
  period?: string;

  @IsOptional()
  @IsIn(['newest', 'oldest', 'name', 'size'])
  sort?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  pageSize?: number;
}
