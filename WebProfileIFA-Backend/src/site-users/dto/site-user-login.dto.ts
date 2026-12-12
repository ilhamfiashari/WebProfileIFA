import { IsNotEmpty, IsString } from 'class-validator';

export class SiteUserLoginDto {
  @IsString()
  @IsNotEmpty()
  idToken: string;
}
