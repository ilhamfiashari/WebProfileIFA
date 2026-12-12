import { Injectable } from '@nestjs/common';
import { GeminiProvider } from './gemini.provider';
import type { LlmProvider } from './llm-provider.interface';

// Every provider id the admin settings UI may offer. Adding a new one is:
// implement LlmProvider, add it here, add its <option> in the admin form.
export const LLM_PROVIDER_IDS = ['gemini'] as const;
export type LlmProviderId = (typeof LLM_PROVIDER_IDS)[number];

export function isKnownLlmProviderId(value: string): value is LlmProviderId {
  return (LLM_PROVIDER_IDS as readonly string[]).includes(value);
}

@Injectable()
export class LlmProviderFactory {
  constructor(private readonly gemini: GeminiProvider) {}

  get(providerId: string | null | undefined): LlmProvider | null {
    if (providerId === 'gemini') return this.gemini;
    return null;
  }
}
