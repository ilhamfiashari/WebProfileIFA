import { Injectable, Logger } from '@nestjs/common';
import type {
  EmbeddingTask,
  LlmAnswerRequest,
  LlmProvider,
} from './llm-provider.interface';

const DEFAULT_MODEL = 'gemini-flash-latest';
// Used only when the configured model is overloaded (503) even after
// retries — a lighter model's answer beats dropping to citation-only mode.
const FALLBACK_MODEL = 'gemini-flash-lite-latest';
// Gemini returns 500/503 under load spikes; they usually clear in seconds.
// One quick retry, then the fallback model — a student is waiting.
const RETRY_DELAYS_MS = [1000];
// Answering here is mostly finding and reformatting rows already in the
// context; a small reasoning budget keeps the counting/totals right without
// the 15–20 s an unbounded "thinking" pass took.
const THINKING_BUDGET = Number(process.env.GEMINI_THINKING_BUDGET ?? 1024);

class GeminiHttpError extends Error {
  constructor(
    readonly status: number,
    body: string,
  ) {
    super(`Gemini API responded ${status}: ${body.slice(0, 300)}`);
  }
}

// Overloaded (500/503) or so slow the request was aborted — both worth one
// more try, or a switch to the lighter model, within the answer deadline.
const isTransient = (error: unknown) =>
  (error instanceof GeminiHttpError &&
    (error.status === 500 || error.status === 503)) ||
  (error instanceof Error && error.name === 'AbortError');
const REQUEST_TIMEOUT_MS = 30_000;
// Everything an answer may spend across retries and the fallback model —
// under nginx's 60 s proxy timeout, so a slow Gemini ends in the citation
// fallback rather than a gateway error.
const ANSWER_DEADLINE_MS = 45_000;
// A question's embedding normally takes well under a second; past this the
// question just goes ahead with keyword search.
const QUERY_EMBED_DEADLINE_MS = 8_000;
const EMBEDDING_MODEL = 'gemini-embedding-001';
// 768 of the model's 3072 dimensions (Matryoshka-trained, so a prefix is a
// valid embedding): a quarter of the storage and scoring work for a
// negligible loss at this corpus size.
const EMBEDDING_DIMENSIONS = 768;
// batchEmbedContents accepts at most 100 requests per call.
const EMBEDDING_BATCH = 100;
// A full, complete answer (e.g. an entire elective-course table) can easily
// run past a low limit and get cut off mid-row — and on "thinking" models
// the reasoning tokens count against this same budget before a single word
// of the answer is written.
const MAX_OUTPUT_TOKENS = 8192;

/** Always appended after the admin-editable system prompt: how an answer is
 * laid out and what it may claim are product guarantees, not something a
 * saved prompt (possibly written before these rules existed) can drop. */
export const ANSWER_RULES = [
  'ATURAN JAWABAN (wajib diikuti):',
  '1. Gunakan HANYA informasi dari DOKUMEN ACUAN. Jangan menambahkan mata kuliah, kode, SKS, tanggal, syarat, atau angka yang tidak tertulis di sana. Jika jawabannya tidak ada, katakan terus terang bahwa informasinya belum tersedia di dokumen dan sarankan bertanya ke dosen wali.',
  '2. Jika jawaban berupa kumpulan item yang punya atribut (mata kuliah beserta kode/SKS/prasyarat, jadwal, tahapan, syarat per kategori, sanksi per jenis pelanggaran, dll.), WAJIB sajikan sebagai tabel Markdown.',
  '3. Tampilkan SEMUA baris yang relevan dari dokumen — jangan dipotong, diringkas, diberi "dll", atau hanya contoh sebagian. Hitung ulang jumlah baris sebelum menjawab.',
  '3a. "Relevan" berarti sesuai dengan kategori, bidang minat, kelompok, semester, atau kode yang disebut dalam pertanyaan. DOKUMEN ACUAN sering memuat beberapa daftar serupa untuk kategori lain (mis. bidang minat AIDE, KSMI, dan RPLSI memiliki tabel masing-masing); jika pertanyaan menyebut satu kategori, JANGAN masukkan baris dari kategori lain, dan jangan menyebutkannya kecuali ditanya.',
  '4. Untuk daftar mata kuliah gunakan kolom: No | Kode | Nama Mata Kuliah | SKS, lalu tambahkan kolom Prasyarat, Semester, atau Kelompok hanya jika datanya ada. Nomori baris 1, 2, 3, … dan setelah tabel sebutkan total (mis. "Total: 13 mata kuliah, 39 SKS") bila relevan.',
  '5. Tabel di dokumen acuan sudah berformat Markdown — salin nilainya apa adanya. Jika data tabel tampil sebagai teks tanpa format, susun kembali menjadi tabel yang rapi.',
  '6. Struktur jawaban: satu kalimat pembuka yang langsung menjawab → tabel atau poin-poin → catatan penting (jika ada) sebagai poin singkat. Hindari paragraf panjang; gunakan poin-poin untuk langkah atau aturan.',
  '7. Tebalkan istilah kunci seperlunya, tetapi jangan tebalkan isi sel tabel.',
  '8. Akhiri dengan baris "_Sumber: <judul dokumen>, hal. <nomor>_" untuk setiap dokumen yang dipakai.',
  '9. Jawab dengan bahasa yang sama dengan pertanyaan mahasiswa, ramah dan to the point. Jangan gunakan blok kode.',
].join('\n');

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
    ANSWER_RULES,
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
  readonly embeddingModel = `${EMBEDDING_MODEL}@${EMBEDDING_DIMENSIONS}`;

  async embedTexts(
    texts: string[],
    task: EmbeddingTask,
    apiKey: string,
  ): Promise<number[][]> {
    const vectors: number[][] = [];
    for (let start = 0; start < texts.length; start += EMBEDDING_BATCH) {
      const batch = texts.slice(start, start + EMBEDDING_BATCH);
      const data = await this.post<{ embeddings?: { values?: number[] }[] }>(
        `${EMBEDDING_MODEL}:batchEmbedContents`,
        apiKey,
        Date.now() +
          (task === 'query' ? QUERY_EMBED_DEADLINE_MS : REQUEST_TIMEOUT_MS),
        {
          requests: batch.map((text) => ({
            model: `models/${EMBEDDING_MODEL}`,
            content: { parts: [{ text }] },
            taskType:
              task === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT',
            outputDimensionality: EMBEDDING_DIMENSIONS,
          })),
        },
      );
      const values = (data.embeddings ?? []).map((item) => item.values ?? []);
      if (
        values.length !== batch.length ||
        values.some((vector) => vector.length !== EMBEDDING_DIMENSIONS)
      ) {
        throw new Error('Gemini embedding response did not match the request');
      }
      vectors.push(...values);
    }
    return vectors;
  }

  private async post<T>(
    method: string,
    apiKey: string,
    deadline: number,
    body: unknown,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.postOnce<T>(method, apiKey, deadline, body);
      } catch (error) {
        if (!isTransient(error) || attempt >= RETRY_DELAYS_MS.length) {
          throw error;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_DELAYS_MS[attempt]),
        );
      }
    }
  }

  private async postOnce<T>(
    method: string,
    apiKey: string,
    deadline: number,
    body: unknown,
  ): Promise<T> {
    const remaining = Math.min(deadline - Date.now(), REQUEST_TIMEOUT_MS);
    if (remaining < 1000) throw new Error('Gemini request deadline exceeded');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${method}?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), remaining);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new GeminiHttpError(res.status, await res.text().catch(() => ''));
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timeout);
    }
  }

  async generateAnswer(request: LlmAnswerRequest): Promise<string> {
    const model = request.model?.trim() || DEFAULT_MODEL;
    const deadline = Date.now() + ANSWER_DEADLINE_MS;
    try {
      return await this.generateWith(model, request, deadline);
    } catch (error) {
      if (!isTransient(error) || model === FALLBACK_MODEL) throw error;
      this.logger.warn(
        `${model} overloaded, answering with ${FALLBACK_MODEL} instead`,
      );
      return this.generateWith(FALLBACK_MODEL, request, deadline);
    }
  }

  private async generateWith(
    model: string,
    request: LlmAnswerRequest,
    deadline: number,
  ): Promise<string> {
    const data = await this.post<{
      candidates?: {
        content?: { parts?: { text?: string }[] };
        finishReason?: string;
      }[];
    }>(
      `${encodeURIComponent(model)}:generateContent`,
      request.apiKey,
      deadline,
      {
        contents: [{ role: 'user', parts: [{ text: buildPrompt(request) }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingBudget: THINKING_BUDGET },
        },
      },
    );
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
  }
}
