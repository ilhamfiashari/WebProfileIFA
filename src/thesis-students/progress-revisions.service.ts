import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRevisionRequestDto } from './dto/create-revision-request.dto';
import { DecideRevisionRequestDto } from './dto/decide-revision-request.dto';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { isReopenOpen, ThesisStudentsService } from './thesis-students.service';

const PENDING = 'Menunggu';

/**
 * Revisions of an entry the supervisor has already reviewed. Before review a
 * student edits the entry directly; after it, the entry is a fixed record, so
 * any change goes through a request the supervisor approves or declines.
 */
@Injectable()
export class ProgressRevisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly students: ThesisStudentsService,
    private readonly mailer: ThesisNotificationMailer,
  ) {}

  async create(
    progressId: string,
    email: string,
    dto: Omit<CreateRevisionRequestDto, 'email'>,
  ) {
    const student = await this.students.findByEmail(email);
    const progress = await this.prisma.thesisProgress.findUnique({
      where: { id: progressId },
    });
    // Same answer for "missing" and "someone else's": no id probing.
    if (!progress || progress.thesisStudentId !== student.id) {
      throw new NotFoundException('Riwayat bimbingan tidak ditemukan.');
    }

    // Until the supervisor leaves a note the entry is still the student's own
    // to edit; only after that does it become a fixed record.
    if (!progress.dosenNotes) {
      throw new BadRequestException(
        'Riwayat ini belum ditinjau dosen, jadi masih bisa kamu ubah langsung.',
      );
    }
    // While the dosen has the entry open for direct editing there is nothing
    // to ask for: the student changes it themselves.
    if (isReopenOpen(progress)) {
      throw new BadRequestException(
        'Riwayat ini sedang dibuka dosen untuk diedit langsung, jadi ubah saja riwayatnya tanpa mengajukan revisi.',
      );
    }
    // A late entry is only ever open for its 24 hours; a revision must not
    // become a way around that deadline.
    if (
      progress.lateFillUntil &&
      progress.lateFillUntil.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Batas waktu 24 jam untuk melengkapi riwayat terlambat ini sudah lewat, jadi tidak bisa direvisi.',
      );
    }

    const notes = dto.notes?.trim();
    const driveLink = dto.driveLink?.trim();
    const changesNotes =
      notes !== undefined && notes !== (progress.notes ?? '');
    const changesLink =
      driveLink !== undefined && driveLink !== progress.driveLink;
    if (!changesNotes && !changesLink) {
      throw new BadRequestException(
        'Isi perubahan yang kamu minta: catatan atau link Drive yang baru.',
      );
    }

    const request = await this.prisma.$transaction(async (tx) => {
      const open = await tx.progressRevisionRequest.count({
        where: { thesisProgressId: progressId, status: PENDING },
      });
      if (open > 0) {
        throw new BadRequestException(
          'Masih ada permintaan revisi yang menunggu persetujuan untuk riwayat ini.',
        );
      }
      return tx.progressRevisionRequest.create({
        data: {
          thesisProgressId: progressId,
          thesisStudentId: student.id,
          proposedNotes: changesNotes ? notes : null,
          proposedDriveLink: changesLink ? driveLink : null,
          reason: dto.reason.trim(),
        },
      });
    });

    void this.mailer
      .notifyAdminRevisionRequest({
        studentName: student.name || student.nim,
        nim: student.nim,
        date: progress.date.toISOString().slice(0, 10),
        reason: request.reason,
      })
      .catch(() => undefined);
    return request;
  }

  listMine(email: string) {
    return this.students.findByEmail(email).then((student) =>
      this.prisma.progressRevisionRequest.findMany({
        where: { thesisStudentId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  async cancel(id: string, email: string) {
    const student = await this.students.findByEmail(email);
    const result = await this.prisma.progressRevisionRequest.updateMany({
      where: { id, thesisStudentId: student.id, status: PENDING },
      data: { status: 'Dibatalkan', reviewedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException(
        'Permintaan revisi tidak ditemukan atau sudah diproses.',
      );
    }
    return { success: true };
  }

  // ---- Supervisor ----

  listForAdmin(status?: string, studentId?: string) {
    return this.prisma.progressRevisionRequest.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(studentId ? { thesisStudentId: studentId } : {}),
      },
      include: {
        progress: {
          select: {
            id: true,
            date: true,
            notes: true,
            driveLink: true,
            status: true,
          },
        },
        thesisStudent: { select: { id: true, nim: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async decide(id: string, dto: DecideRevisionRequestDto) {
    const dosenNotes = dto.dosenNotes?.trim() || null;
    const approved = dto.decision === 'Disetujui';

    const decided = await this.prisma.$transaction(async (tx) => {
      // The status check inside the update makes a double click, or two
      // supervisors' tabs, decide exactly once.
      const claimed = await tx.progressRevisionRequest.updateMany({
        where: { id, status: PENDING },
        data: { status: dto.decision, dosenNotes, reviewedAt: new Date() },
      });
      if (claimed.count === 0) {
        const exists = await tx.progressRevisionRequest.findUnique({
          where: { id },
        });
        if (!exists)
          throw new NotFoundException('Permintaan revisi tidak ditemukan.');
        throw new BadRequestException('Permintaan revisi ini sudah diproses.');
      }
      const request = await tx.progressRevisionRequest.findUniqueOrThrow({
        where: { id },
        include: { progress: true, thesisStudent: true },
      });
      if (approved) {
        await tx.thesisProgress.update({
          where: { id: request.thesisProgressId },
          data: {
            ...(request.proposedNotes !== null
              ? { notes: request.proposedNotes }
              : {}),
            ...(request.proposedDriveLink !== null
              ? { driveLink: request.proposedDriveLink }
              : {}),
            // The content changed, so it needs a fresh review (and stops
            // counting as approved progress until it gets one).
            status: PENDING,
          },
        });
      }
      return request;
    });

    const student = decided.thesisStudent;
    if (student.email && student.notifyEmailEnabled) {
      void this.mailer
        .notifyStudentRevisionDecided({
          to: student.email,
          locale: student.locale,
          studentName: student.name || student.nim,
          date: decided.progress.date.toISOString().slice(0, 10),
          approved,
          dosenNotes,
        })
        .catch(() => undefined);
    }
    return decided;
  }
}
