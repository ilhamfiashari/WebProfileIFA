import { IsOptional, IsString, MaxLength } from 'class-validator';

export class VerifyAccessCodeDto {
  @IsString()
  @MaxLength(64)
  code: string;

  // Overwritten with the verified visitor's email before validation runs
  // (see StudentSelfService); kept on the DTO so the frontend's payload is
  // still accepted.
  @IsOptional()
  @IsString()
  @MaxLength(254)
  email?: string;
}
