import { Injectable } from '@nestjs/common';
import type { LlmAnswerRequest, LlmProvider } from './llm-provider.interface';

const DEFAULT_MODEL = 'gemini-flash-latest';
const REQUEST_TIMEOUT_MS = 20_000;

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
          generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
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
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('');
      if (!text?.trim()) throw new Error('Gemini API returned an empty answer');
      return text.trim();
    } finally {
      clearTimeout(timeout);
    }
  }
}
