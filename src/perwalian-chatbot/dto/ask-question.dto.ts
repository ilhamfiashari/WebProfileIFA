import { IsString, MaxLength, MinLength } from 'class-validator';

export class AskQuestionDto {
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  question: string;

  // The caller's identity comes from @CurrentServiceUser() in the
  // controller (the guard's own verified token), never from a client field.
}
