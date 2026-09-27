import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret, encryptSecret } from '../common/secret-crypto';
import { UpdateChatSettingsDto } from './dto/update-chat-settings.dto';

const SETTINGS_ID = 'default';

export const DEFAULT_SYSTEM_PROMPT =
  'Kamu adalah asisten perwalian akademik Program Studi Informatika ITERA. ' +
  'Jawab HANYA berdasarkan potongan dokumen yang diberikan di bawah, dengan bahasa yang ramah. ' +
  'Fokus langsung ke inti pertanyaan mahasiswa — jangan bertele-tele dengan basa-basi atau menambahkan informasi yang tidak diminta. ' +
  'PENTING: "ringkas" hanya berlaku untuk gaya bahasa, BUKAN untuk data. ' +
  'Jika dokumen berisi daftar (misalnya daftar mata kuliah, jadwal, atau syarat), tampilkan SEMUA baris/item yang relevan dari dokumen — ' +
  'jangan meringkas, memotong, atau hanya menampilkan sebagian dari sebuah daftar/tabel. ' +
  'Format jawaban dengan Markdown agar mudah dibaca: gunakan poin-poin (bullet/nomor) untuk daftar, ' +
  'tabel Markdown untuk data tabular, dan **tebalkan** kata atau frasa kunci yang paling penting dalam jawaban. ' +
  'Sebutkan sumbernya (nomor dan judul dokumen) secara singkat di akhir jawaban. ' +
  'Jika jawabannya tidak ada di dokumen, katakan dengan jujur bahwa informasinya tidak tersedia dan sarankan mahasiswa bertanya langsung ke dosen wali — jangan mengarang jawaban.';

export type PublicChatSettings = {
  enabled: boolean;
  provider: string | null;
  model: string | null;
  systemPrompt: string;
  dailyQuestionLimit: number;
  hasApiKey: boolean;
  updatedAt: Date | null;
};

@Injectable()
export class PerwalianChatSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getRow() {
    return this.prisma.perwalianChatSetting.findUnique({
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
      hasApiKey: Boolean(row?.apiKeyCiphertext),
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** Internal use only (perwalian-chat.service.ts) — never exposed over HTTP. */
  async getDecryptedApiKey(): Promise<string | null> {
    const row = await this.getRow();
    if (!row?.apiKeyCiphertext) return null;
    try {
      return decryptSecret(row.apiKeyCiphertext);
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
          : encryptSecret(dto.apiKey.trim());

    await this.prisma.perwalianChatSetting.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        enabled: dto.enabled ?? false,
        provider: dto.provider ?? null,
        model: dto.model ?? null,
        systemPrompt: dto.systemPrompt ?? null,
        dailyQuestionLimit: dto.dailyQuestionLimit ?? 20,
        apiKeyCiphertext: apiKeyCiphertext ?? null,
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
        ...(apiKeyCiphertext !== undefined ? { apiKeyCiphertext } : {}),
      },
    });
    return this.getPublic();
  }
}
