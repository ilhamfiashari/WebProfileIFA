import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { PAGE_THEME_IDS } from '../page-themes';

export class HomeThemesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(PAGE_THEME_IDS.home, { each: true })
  enabled: string[];

  @IsIn(PAGE_THEME_IDS.home)
  default: string;
}

export class AboutThemesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(PAGE_THEME_IDS.about, { each: true })
  enabled: string[];

  @IsIn(PAGE_THEME_IDS.about)
  default: string;
}

// Either page may be left out; the one that is sent replaces its stored value.
export class UpdatePageThemesDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => HomeThemesDto)
  home?: HomeThemesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AboutThemesDto)
  about?: AboutThemesDto;
}
