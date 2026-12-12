import { IsString, Matches } from 'class-validator';

export class ConfirmTotpDto {
  // Base32 (RFC 4648), as returned by mfa/totp/setup.
  @IsString()
  @Matches(/^[A-Z2-7]{16,64}$/, { message: 'Secret tidak valid.' })
  secret: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Kode harus 6 digit angka.' })
  code: string;
}
