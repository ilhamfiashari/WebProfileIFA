import { IsString, Matches, MaxLength } from 'class-validator';

export class CompletePassphraseResetDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Kode harus 6 digit angka.' })
  code: string;

  @IsString()
  @MaxLength(256)
  passphrase: string;
}
