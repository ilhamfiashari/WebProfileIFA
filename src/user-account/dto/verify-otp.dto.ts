import { IsString, Matches } from 'class-validator';

export class VerifyOtpDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Kode harus 6 digit angka.' })
  code: string;
}
