import { Injectable, Logger } from '@nestjs/common';
import type { LlmAnswerRequest, LlmProvider } from './llm-provider.interface';

const DEFAULT_MODEL = 'gemini-flash-latest';
const REQUEST_TIMEOUT_MS = 30_000;
// A full, complete answer (e.g. an entire elective-course table) can easily
// run past a low limit and get cut off mid-row/mid-sentence — 1024 was too
// tight and silently truncated real answers. This is generous headroom for
// a student-advising answer; still well under any practical cost concern.
const MAX_OUTPUT_TOKENS = 4096;

function buildPrompt(request: LlmAnswerRequest): string {
  const context = request.contextChunks
    .map(
      (chunk, index) =>
        `[Sumber ${index + 1}: ${chunk.label}${chunk.page ? `, hal. ${chunk.page}` : ''}]\n${chunk.content}`,
    )
    .join('\n\n');
  return [
    request.systemPrompt,
    '',
    '--- DOKUMEN ACUAN ---',
    context || '(tidak ada dokumen relevan yang ditemukan)',
    '--- AKHIR DOKUMEN ---',
    '',
    `Pertanyaan mahasiswa: ${request.question}`,
  ].join('\n');
}

/** Google Gemini via the public generateContent REST API — no SDK dependency. */
@Injectable()
export class GeminiProvider implements LlmProvider {
  private readonly logger = new Logger(GeminiProvider.name);

  async generateAnswer(request: LlmAnswerRequest): Promise<string> {
    const model = request.model?.trim() || DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(request.apiKey)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: buildPrompt(request) }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
          },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(
          `Gemini API responded ${res.status}: ${body.slice(0, 300)}`,
        );
      }
      const data = (await res.json()) as {
        candidates?: {
          content?: { parts?: { text?: string }[] };
          finishReason?: string;
        }[];
      };
      const candidate = data.candidates?.[0];
      const text = candidate?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('');
      if (!text?.trim()) throw new Error('Gemini API returned an empty answer');
      if (candidate?.finishReason === 'MAX_TOKENS') {
        // The answer is still usable (whatever was generated so far), just
        // possibly cut off — log it so a recurring pattern is visible
        // instead of silently shipping truncated answers to students.
        this.logger.warn(
          `Gemini answer hit MAX_TOKENS (${MAX_OUTPUT_TOKENS}) and may be truncated`,
        );
      }
      return text.trim();
    } finally {
      clearTimeout(timeout);
    }
  }
}
