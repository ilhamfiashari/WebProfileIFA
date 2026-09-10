import { IsBoolean, IsString, MaxLength } from 'class-validator';

export class UpdateSeoDefaultsDto {
  @IsString()
  @MaxLength(200)
  siteTitleFormat: string;

  @IsString()
  @MaxLength(300)
  metaDescriptionDefault: string;

  @IsString()
  @MaxLength(200)
  ogTitleFormat: string;

  @IsString()
  @MaxLength(300)
  ogDescriptionDefault: string;

  @IsBoolean()
  schemaEnabled: boolean;
}
