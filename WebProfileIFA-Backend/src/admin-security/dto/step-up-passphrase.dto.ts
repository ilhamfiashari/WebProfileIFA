import { IsString, MaxLength } from 'class-validator';

export class StepUpPassphraseDto {
  @IsString()
  @MaxLength(256)
  passphrase: string;
}
