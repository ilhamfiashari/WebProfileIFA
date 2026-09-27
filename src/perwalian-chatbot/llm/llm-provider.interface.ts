export type LlmContextChunk = {
  label: string;
  page: number | null;
  content: string;
};

export type LlmAnswerRequest = {
  question: string;
  contextChunks: LlmContextChunk[];
  systemPrompt: string;
  model: string | null;
  apiKey: string;
};

/**
 * One method, one job: turn a question plus the retrieved chunks into a
 * natural-language answer. Implementations must throw on any failure
 * (network, non-2xx, timeout) — perwalian-chat.service.ts treats a throw as
 * "fall back to Mode 1", never as a message to show the student directly.
 */
export interface LlmProvider {
  generateAnswer(request: LlmAnswerRequest): Promise<string>;
}
