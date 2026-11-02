import { IsString, MaxLength } from 'class-validator';

export class PassphraseDto {
  // The strength rules live in validatePassphrase; this cap only keeps an
  // oversized body away from the Argon2 hash.
  @IsString()
  @MaxLength(256)
  passphrase: string;
}
