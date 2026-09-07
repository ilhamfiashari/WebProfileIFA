import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectThesisStudentRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
