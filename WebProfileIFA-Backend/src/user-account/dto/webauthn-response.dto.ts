import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

// The credential JSON is produced by the browser and fully validated by
// SimpleWebAuthn (challenge, origin, RP ID, signature); only its shape as an
// object is checked here.
export class WebAuthnResponseDto {
  @IsObject()
  response: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  deviceName?: string;
}
