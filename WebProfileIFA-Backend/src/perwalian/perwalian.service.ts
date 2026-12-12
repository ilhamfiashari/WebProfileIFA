import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeLocale } from '../common/i18n';
import { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { CreatePerwalianRequestDto } from './dto/create-perwalian-request.dto';

export const PERWALIAN_EMAIL_DOMAINS = [
  '@student.itera.ac.id',
  '@if.itera.ac.id',
] as const;

export function normalizePerwalianEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function extractNimFromPerwalianEmail(email: string): string | null {
  const localPart = normalizePerwalianEmail(email).split('@')[0] ?? '';
  // ITERA NIM is numeric. Supporting 8+ digits keeps this resilient to
  // cohorts whose NIM length differs while avoiding accidental short ids.
  return localPart.match(/\d{8,}/)?.[0] ?? null;
}

export function assertPerwalianEmail(email: string): string {
  const normalized = normalizePerwalianEmail(email);
  if (!PERWALIAN_EMAIL_DOMAINS.some((domain) => normalized.endsWith(domain))) {
    throw new BadRequestException(
      'Gunakan email kampus @student.itera.ac.id atau @if.itera.ac.id.',
    );
  }
  const nim = extractNimFromPerwalianEmail(normalized);
  if (!nim) {
    throw new BadRequestException(
      'NIM tidak ditemukan pada alamat email kampus kamu.',
    );
  }
  return nim;
}

@Injectable()
export class PerwalianService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: ThesisNotificationMailer,
  ) {}

  async findMe(email: string) {
    const normalized = normalizePerwalianEmail(email);
    const student = await this.prisma.perwalianStudent.findUnique({
      where: { email: normalized },
    });
    // An explicit approval may use a student's personal address. Only
    // unregistered accounts must satisfy the campus-email registration rule.
    const nim = student?.nim ?? assertPerwalianEmail(normalized);
    const pending = !student
      ? await this.prisma.perwalianStudentRequest.findFirst({
          where: { email: normalized, status: 'Pending' },
          select: { id: true },
        })
      : null;
    return {
      registered: Boolean(student),
      pending: Boolean(pending),
      nim,
      student,
    };
  }

  async submitRequest(dto: CreatePerwalianRequestDto) {
    const email = normalizePerwalianEmail(dto.email);
    const nim = assertPerwalianEmail(email);

    const existingStudent = await this.prisma.perwalianStudent.findFirst({
      where: { OR: [{ email }, { nim }] },
    });
    if (existingStudent) {
      throw new BadRequestException(
        'Kamu sudah terdaftar sebagai mahasiswa wali. Silakan masuk ke chatbot saat tersedia.',
      );
    }

    const existingPending = await this.prisma.perwalianStudentRequest.findFirst(
      {
        where: { status: 'Pending', OR: [{ email }, { nim }] },
      },
    );
    if (existingPending) {
      throw new BadRequestException(
        'Pengajuan untuk akun ini sedang diproses.',
      );
    }

    const request = await this.prisma.perwalianStudentRequest.create({
      data: {
        nim,
        email,
        angkatan: dto.angkatan,
        sks: dto.sks,
        locale: normalizeLocale(dto.locale),
        status: 'Pending',
      },
    });
    void this.mailer
      .notifyAdminPerwalianRequest({
        nim,
        email,
        angkatan: dto.angkatan,
        sks: dto.sks ?? null,
      })
      .catch(() => undefined);
    return { success: true, id: request.id, nim };
  }

  listRequests(status?: string) {
    return this.prisma.perwalianStudentRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async approveRequest(id: string) {
    const request = await this.findPendingRequest(id);
    await this.prisma.$transaction([
      this.prisma.perwalianStudent.upsert({
        where: { email: request.email },
        create: {
          nim: request.nim,
          email: request.email,
          angkatan: request.angkatan,
          sks: request.sks,
        },
        update: { angkatan: request.angkatan, sks: request.sks },
      }),
      this.prisma.perwalianStudentRequest.update({
        where: { id },
        data: {
          status: 'Approved',
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      }),
    ]);
    this.notifyDecision(request, true, null);
    return { success: true };
  }

  async rejectRequest(id: string, reason?: string) {
    const request = await this.findPendingRequest(id);
    const cleanReason = reason?.trim() || null;
    await this.prisma.perwalianStudentRequest.update({
      where: { id },
      data: {
        status: 'Rejected',
        reviewedAt: new Date(),
        rejectionReason: cleanReason,
      },
    });
    this.notifyDecision(request, false, cleanReason);
    return { success: true };
  }

  private notifyDecision(
    request: { email: string; nim: string; locale: string },
    approved: boolean,
    reason: string | null,
  ) {
    void this.mailer
      .notifyStudentPerwalianDecision({
        to: request.email,
        nim: request.nim,
        approved,
        reason,
        locale: request.locale,
      })
      .catch(() => undefined);
  }

  private async findPendingRequest(id: string) {
    const request = await this.prisma.perwalianStudentRequest.findUnique({
      where: { id },
    });
    if (!request)
      throw new NotFoundException('Pengajuan perwalian tidak ditemukan.');
    if (request.status !== 'Pending') {
      throw new BadRequestException('Pengajuan ini sudah diproses sebelumnya.');
    }
    return request;
  }
}
