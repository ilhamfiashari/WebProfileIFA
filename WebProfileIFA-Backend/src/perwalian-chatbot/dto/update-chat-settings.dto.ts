import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LLM_PROVIDER_IDS } from '../llm/llm-provider.factory';

export class UpdateChatSettingsDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsIn(LLM_PROVIDER_IDS)
  provider?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  // Omit to leave the stored key untouched; "" clears it. Never returned
  // back to the client — see PerwalianChatSettingsService.toPublicShape.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  apiKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  systemPrompt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  dailyQuestionLimit?: number;
}
