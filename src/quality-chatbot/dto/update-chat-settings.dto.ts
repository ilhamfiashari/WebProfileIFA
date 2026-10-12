import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// "gemini" or "groq" generate Mode 2 answers; retrieval always embeds via
// Gemini regardless (Groq has no embeddings API) — see
// QualityChatSettingsService's doc comment.
export class UpdateChatSettingsDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsIn(['gemini', 'groq'])
  provider?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  // Gemini API key — required either way (embeddings), and also the
  // generation key when provider is "gemini". Omit to leave the stored key
  // untouched; "" clears it. Never returned back to the client — see
  // QualityChatSettingsService.getPublic.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  apiKey?: string;

  // Groq API key — only used when provider is "groq". Same omit/clear
  // convention as apiKey.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  groqApiKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  systemPrompt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  dailyQuestionLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  topP?: number;

  @IsOptional()
  @IsInt()
  @Min(64)
  @Max(8192)
  maxOutputTokens?: number;
}
