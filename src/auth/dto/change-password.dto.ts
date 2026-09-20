import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MaxLength(200)
  currentPassword: string;

  @IsString()
  @MinLength(12, {
    message: 'New password must be at least 12 characters long',
  })
  @MaxLength(72)
  newPassword: string;

  // Signs every *other* login out. Defaults to on when omitted: a password
  // change is most often a reaction to something, and leaving old sessions
  // alive would defeat it.
  @IsOptional()
  @IsBoolean()
  logoutOtherSessions?: boolean;
}
