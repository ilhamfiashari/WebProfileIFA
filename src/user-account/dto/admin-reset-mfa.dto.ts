import { IsEmail } from 'class-validator';

export class AdminResetMfaDto {
  @IsEmail()
  email: string;
}
