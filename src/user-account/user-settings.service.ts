import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { normalizeLocale } from '../common/i18n';
import { PrismaService } from '../prisma/prisma.service';
import { UserAccountMailer } from './user-account-mailer';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import { UserSessionsService } from './user-sessions.service';
import type { RequestMeta } from './user-account.constants';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';

@Injectable()
export class UserSettingsService {
  constructor(
    private prisma: PrismaService,
    private mfa: UserMfaService,
    private sessions: UserSessionsService,
    private mailer: UserAccountMailer,
    private activity: UserActivityService,
  ) {}

  private findStudent(email: string) {
    return this.prisma.thesisStudent.findUnique({ where: { email } });
  }

  private async requireStudent(email: string) {
    const student = await this.findStudent(email);
    if (!student) {
      throw new NotFoundException(
        'Akun ini belum terdaftar sebagai mahasiswa bimbingan.',
      );
    }
    return student;
  }

  async getSettings(email: string, sid: string | undefined) {
    const [student, mfa, sessions, deletion] = await Promise.all([
      this.findStudent(email),
      this.mfa.getState(email),
      this.sessions.list(email, sid),
      this.prisma.accountDeletionRequest.findFirst({
        where: { email, status: 'Pending' },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      email,
      // Every login here is a Google account whose email Google itself has
      // verified — the callback rejects the login otherwise.
      emailVerified: true,
      // Students have no password of their own; identity is the Google account.
      passwordLogin: false,
      isStudent: student !== null,
      notifyEmail: student?.notifyEmailEnabled ?? true,
      notifyReminder: student?.notifyReminderEnabled ?? true,
      locale: normalizeLocale(student?.locale),
      mfa,
      activeSessionCount: sessions.length,
      deletionRequest: deletion
        ? { id: deletion.id, createdAt: deletion.createdAt }
        : null,
    };
  }

  async updatePreferences(email: string, dto: UpdatePreferencesDto) {
    const student = await this.requireStudent(email);
    if (
      dto.notifyEmail === undefined &&
      dto.notifyReminder === undefined &&
      dto.locale === undefined
    ) {
      throw new BadRequestException('Tidak ada perubahan.');
    }
    const updated = await this.prisma.thesisStudent.update({
      where: { id: student.id },
      data: {
        ...(dto.notifyEmail !== undefined && {
          notifyEmailEnabled: dto.notifyEmail,
        }),
        ...(dto.notifyReminder !== undefined && {
          notifyReminderEnabled: dto.notifyReminder,
        }),
        ...(dto.locale !== undefined && {
          locale: normalizeLocale(dto.locale),
        }),
      },
    });
    return {
      notifyEmail: updated.notifyEmailEnabled,
      notifyReminder: updated.notifyReminderEnabled,
      locale: normalizeLocale(updated.locale),
    };
  }

  async requestDeletion(
    email: string,
    reason: string | undefined,
    meta: RequestMeta = {},
  ) {
    const student = await this.requireStudent(email);
    const existing = await this.prisma.accountDeletionRequest.findFirst({
      where: { email, status: 'Pending' },
    });
    if (existing) {
      return { id: existing.id, createdAt: existing.createdAt };
    }

    const request = await this.prisma.accountDeletionRequest.create({
      data: {
        email,
        nim: student.nim,
        reason: reason?.trim() || null,
      },
    });
    await this.activity.record(email, 'deletion_requested', meta);
    void this.mailer
      .notifyAdminAccountDeletionRequest({
        name: student.name || student.nim,
        nim: student.nim,
        email,
        reason: request.reason,
      })
      .catch(() => {});
    return { id: request.id, createdAt: request.createdAt };
  }

  async cancelDeletion(email: string, meta: RequestMeta = {}) {
    const result = await this.prisma.accountDeletionRequest.updateMany({
      where: { email, status: 'Pending' },
      data: { status: 'Cancelled', processedAt: new Date() },
    });
    if (result.count > 0) {
      await this.activity.record(email, 'deletion_cancelled', meta);
    }
    return { cancelled: result.count };
  }

  // ---- admin -----------------------------------------------------------

  listDeletionRequests(status?: string) {
    return this.prisma.accountDeletionRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async markDeletionProcessed(id: string) {
    const result = await this.prisma.accountDeletionRequest.updateMany({
      where: { id, status: 'Pending' },
      data: { status: 'Processed', processedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException(
        'Permintaan tidak ditemukan atau sudah selesai.',
      );
    }
    return { success: true };
  }
}
