import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret, encryptSecret } from '../common/secret-crypto';
import { UpdateChatSettingsDto } from './dto/update-chat-settings.dto';

const SETTINGS_ID = 'default';
// Distinct from Perwalian's 'perwalian-chat-secret-v1' so neither feature's
// stored key can ever be decrypted with the other's purpose string.
const SECRET_PURPOSE = 'quality-chatbot-secret-v1';
// Groq's key gets its own purpose too, so a bug can't cross-decrypt it
// against the Gemini key (or vice versa).
const GROQ_SECRET_PURPOSE = 'quality-chatbot-groq-secret-v1';

export const DEFAULT_SYSTEM_PROMPT =
  'Kamu adalah asisten penjaminan mutu Program Studi Informatika ITERA, membantu admin menjawab ' +
  'pertanyaan seputar SPMI, akreditasi (LAM, BAN-PT), dan dokumen mutu. ' +
  'Jawab HANYA berdasarkan konteks dokumen yang diberikan, dengan bahasa yang jelas dan ringkas. ' +
  'Jika dokumen berisi daftar atau langkah-langkah, tampilkan SEMUA item yang relevan — jangan meringkas atau memotong daftar. ' +
  'Format jawaban dengan Markdown: poin-poin untuk daftar, tabel Markdown untuk data tabular, dan **tebalkan** istilah kunci. ' +
  'Jika jawabannya tidak ada di dokumen, katakan dengan jujur bahwa informasinya tidak tersedia — jangan mengarang jawaban.';

const DEFAULT_TEMPERATURE = 0.3;
const DEFAULT_TOP_P = 0.9;
const DEFAULT_MAX_OUTPUT_TOKENS = 1024;

export type PublicChatSettings = {
  enabled: boolean;
  provider: string | null;
  model: string | null;
  systemPrompt: string;
  dailyQuestionLimit: number;
  temperature: number;
  topP: number;
  maxOutputTokens: number;
  hasApiKey: boolean;
  hasGroqApiKey: boolean;
  updatedAt: Date | null;
};

@Injectable()
export class QualityChatSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getRow() {
    return this.prisma.qualityChatSetting.findUnique({
      where: { id: SETTINGS_ID },
    });
  }

  async getPublic(): Promise<PublicChatSettings> {
    const row = await this.getRow();
    return {
      enabled: row?.enabled ?? false,
      provider: row?.provider ?? null,
      model: row?.model ?? null,
      systemPrompt: row?.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      dailyQuestionLimit: row?.dailyQuestionLimit ?? 20,
      temperature: row?.temperature ?? DEFAULT_TEMPERATURE,
      topP: row?.topP ?? DEFAULT_TOP_P,
      maxOutputTokens: row?.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
      hasApiKey: Boolean(row?.apiKeyCiphertext),
      hasGroqApiKey: Boolean(row?.groqApiKeyCiphertext),
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** Internal use only (quality-chat.service.ts, quality-document.service.ts)
   * — never exposed over HTTP. Always the Gemini key — used for embeddings
   * regardless of which provider generates the answer. */
  async getDecryptedApiKey(): Promise<string | null> {
    const row = await this.getRow();
    if (!row?.apiKeyCiphertext) return null;
    try {
      return decryptSecret(row.apiKeyCiphertext, SECRET_PURPOSE);
    } catch {
      return null;
    }
  }

  /** Internal use only — the Groq key, needed only when provider is "groq". */
  async getDecryptedGroqApiKey(): Promise<string | null> {
    const row = await this.getRow();
    if (!row?.groqApiKeyCiphertext) return null;
    try {
      return decryptSecret(row.groqApiKeyCiphertext, GROQ_SECRET_PURPOSE);
    } catch {
      return null;
    }
  }

  async update(dto: UpdateChatSettingsDto): Promise<PublicChatSettings> {
    const apiKeyCiphertext =
      dto.apiKey === undefined
        ? undefined
        : dto.apiKey.trim() === ''
          ? null
          : encryptSecret(dto.apiKey.trim(), SECRET_PURPOSE);
    const groqApiKeyCiphertext =
      dto.groqApiKey === undefined
        ? undefined
        : dto.groqApiKey.trim() === ''
          ? null
          : encryptSecret(dto.groqApiKey.trim(), GROQ_SECRET_PURPOSE);

    await this.prisma.qualityChatSetting.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        enabled: dto.enabled ?? false,
        provider: dto.provider ?? null,
        model: dto.model ?? null,
        systemPrompt: dto.systemPrompt ?? null,
        dailyQuestionLimit: dto.dailyQuestionLimit ?? 20,
        temperature: dto.temperature ?? DEFAULT_TEMPERATURE,
        topP: dto.topP ?? DEFAULT_TOP_P,
        maxOutputTokens: dto.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
        apiKeyCiphertext: apiKeyCiphertext ?? null,
        groqApiKeyCiphertext: groqApiKeyCiphertext ?? null,
      },
      update: {
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.provider !== undefined ? { provider: dto.provider } : {}),
        ...(dto.model !== undefined ? { model: dto.model } : {}),
        ...(dto.systemPrompt !== undefined
          ? { systemPrompt: dto.systemPrompt }
          : {}),
        ...(dto.dailyQuestionLimit !== undefined
          ? { dailyQuestionLimit: dto.dailyQuestionLimit }
          : {}),
        ...(dto.temperature !== undefined
          ? { temperature: dto.temperature }
          : {}),
        ...(dto.topP !== undefined ? { topP: dto.topP } : {}),
        ...(dto.maxOutputTokens !== undefined
          ? { maxOutputTokens: dto.maxOutputTokens }
          : {}),
        ...(apiKeyCiphertext !== undefined ? { apiKeyCiphertext } : {}),
        ...(groqApiKeyCiphertext !== undefined ? { groqApiKeyCiphertext } : {}),
      },
    });
    return this.getPublic();
  }
}
