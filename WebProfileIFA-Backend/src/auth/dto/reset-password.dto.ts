import {
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @Length(43, 43)
  @Matches(/^[A-Za-z0-9_-]+$/)
  token: string;

  @IsString()
  @MinLength(12, {
    message: 'New password must be at least 12 characters long',
  })
  @MaxLength(72)
  newPassword: string;
}
