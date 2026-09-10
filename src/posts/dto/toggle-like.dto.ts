import { IsEmail } from 'class-validator';

export class ToggleLikeDto {
  @IsEmail()
  email: string;
}
