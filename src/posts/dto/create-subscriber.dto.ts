import { IsBoolean, IsEmail, IsOptional, MaxLength } from 'class-validator';

export class CreateSubscriberDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsOptional()
  @IsBoolean()
  sendWelcome?: boolean;
}
