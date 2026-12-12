import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AskQuestionDto {
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  question: string;

  // The caller's identity comes from @CurrentServiceUser() in the
  // controller (the guard's own verified token), never from a client field.

  // Student's choice between an AI-composed answer and a search-only
  // citation dump. Only 'search' actually changes anything server-side (it
  // skips the LLM call outright) — omitted or 'llm' keeps today's default
  // behaviour (try the LLM if the admin has it enabled, fall back to search
  // on any failure). A student can never force AI mode the admin didn't
  // enable; this only ever narrows what already happens.
  @IsOptional()
  @IsIn(['llm', 'search'])
  preferredMode?: 'llm' | 'search';
}
