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

  // Only 'search' actually changes anything server-side (skips the Gemini
  // generation call outright) — omitted or 'llm' keeps the default
  // behaviour (try the LLM if enabled + a key is configured, fall back to
  // raw citations on any failure).
  @IsOptional()
  @IsIn(['llm', 'search'])
  preferredMode?: 'llm' | 'search';
}
