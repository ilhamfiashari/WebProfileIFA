import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateThesisLogbookDto {
  @IsString()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  submissionNote?: string;
}
