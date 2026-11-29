import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class SubscribeNewsletterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  // Optional honeypot field: real users never fill it; bots that do get a
  // quiet no-op so spam scripts cannot tell they were dropped.
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}
