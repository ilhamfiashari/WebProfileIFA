import { IsEmail } from 'class-validator';

export class SiteUserLogoutDto {
  @IsEmail()
  email: string;
}
