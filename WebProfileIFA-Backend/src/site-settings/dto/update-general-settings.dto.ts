import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Only a path the uploads controller itself would hand back — never an
// arbitrary URL — since this gets embedded as an <img>/<Image> src on every
// page the moment it's saved.
const LOGO_URL_PATTERN = /^\/uploads\/image\/[a-zA-Z0-9-]+\.(png|jpg|jpeg)$/;

export class UpdateGeneralSettingsDto {
  @IsString()
  @MaxLength(100)
  siteTitle: string;

  @IsString()
  @MaxLength(200)
  tagline: string;

  @IsOptional()
  @Matches(LOGO_URL_PATTERN, {
    message: 'logoUrl must be an uploaded image path',
  })
  logoUrl: string | null;
}
