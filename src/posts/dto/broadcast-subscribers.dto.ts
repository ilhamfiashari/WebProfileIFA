import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class BroadcastSubscribersDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  postSlug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  testEmail?: string;
}
