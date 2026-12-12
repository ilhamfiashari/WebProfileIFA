import { IsString, MaxLength } from 'class-validator';

export class RecoveryCodeDto {
  @IsString()
  @MaxLength(32)
  code: string;
}
