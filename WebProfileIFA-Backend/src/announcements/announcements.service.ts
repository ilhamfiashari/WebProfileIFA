import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

const FINISHED_STATUS = 'Selesai';

@Injectable()
export class AnnouncementsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AnnouncementsService.name);
  // Stops a retry from running alongside the delivery it is retrying.
  private readonly delivering = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: ThesisNotificationMailer,
  ) {}

  /** A restart mid-delivery leaves recipients "pending": pick them back up. */
  async onApplicationBootstrap() {
    const unfinished = await this.prisma.announcement.findMany({
      where: { status: 'sending' },
      select: { id: true },
    });
    for (const { id } of unfinished) void this.deliver(id);
  }

  async create(dto: CreateAnnouncementDto) {
    const students =
      dto.audience === 'all'
        ? await this.prisma.thesisStudent.findMany({
            // A finished student can no longer sign in, so isn't addressed.
            where: { status: { not: FINISHED_STATUS } },
            select: { id: true },
          })
        : await this.selectedStudents(dto.studentIds ?? []);

    if (students.length === 0) {
      throw new BadRequestException('There are no students to send this to.');
    }

    const announcement = await this.prisma.announcement.create({
      data: {
        title: dto.title,
        body: dto.body,
        urgent: dto.urgent ?? false,
        audience: dto.audience,
        recipientCount: students.length,
        recipients: {
          create: students.map((student) => ({ thesisStudentId: student.id })),
        },
      },
    });

    // Emails go out after the response: a hundred SMTP round trips shouldn't
    // hold the admin's request open.
    void this.deliver(announcement.id);
    return announcement;
  }

  private async selectedStudents(ids: string[]) {
    if (ids.length === 0) {
      throw new BadRequestException('Choose at least one student.');
    }
    const found = await this.prisma.thesisStudent.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException(
        'One or more selected students do not exist.',
      );
    }
    return found;
  }

  /** Emails every recipient still "pending". Safe to call again: it only ever
   * touches recipients that haven't been attempted. */
  async deliver(announcementId: string): Promise<void> {
    if (this.delivering.has(announcementId)) return;
    this.delivering.add(announcementId);
    try {
      const announcement = await this.prisma.announcement.findUnique({
        where: { id: announcementId },
      });
      if (!announcement) return;

      const pending = await this.prisma.announcementRecipient.findMany({
        where: { announcementId, emailStatus: 'pending' },
        include: {
          thesisStudent: {
            select: {
              email: true,
              name: true,
              nim: true,
              locale: true,
              notifyEmailEnabled: true,
            },
          },
        },
      });

      for (const recipient of pending) {
        const student = recipient.thesisStudent;
        let emailStatus: 'sent' | 'skipped' | 'failed';
        if (!student.email) {
          emailStatus = 'skipped';
        } else if (!announcement.urgent && !student.notifyEmailEnabled) {
          // Their choice is respected unless the supervisor marked it urgent.
          emailStatus = 'skipped';
        } else {
          const ok = await this.mailer.notifyStudentAnnouncement({
            to: student.email,
            studentName: student.name || student.nim,
            title: announcement.title,
            body: announcement.body,
            urgent: announcement.urgent,
            locale: student.locale,
          });
          emailStatus = ok ? 'sent' : 'failed';
        }
        await this.prisma.announcementRecipient.update({
          where: { id: recipient.id },
          data: { emailStatus },
        });
      }

      const stillPending = await this.prisma.announcementRecipient.count({
        where: { announcementId, emailStatus: 'pending' },
      });
      if (stillPending === 0) {
        await this.prisma.announcement.update({
          where: { id: announcementId },
          data: { status: 'sent', sentAt: new Date() },
        });
      }
    } catch (error) {
      this.logger.error(
        `Delivering announcement ${announcementId} failed: ${(error as Error).message}`,
      );
    } finally {
      this.delivering.delete(announcementId);
    }
  }

  /** Re-attempts the recipients whose email failed (e.g. SMTP was down). */
  async retryFailed(id: string) {
    await this.findOneOrFail(id);
    await this.prisma.announcementRecipient.updateMany({
      where: { announcementId: id, emailStatus: 'failed' },
      data: { emailStatus: 'pending' },
    });
    await this.prisma.announcement.update({
      where: { id },
      data: { status: 'sending', sentAt: null },
    });
    void this.deliver(id);
    return this.findOne(id);
  }

  private async findOneOrFail(id: string) {
    const announcement = await this.prisma.announcement.findUnique({
      where: { id },
    });
    if (!announcement) throw new NotFoundException('Announcement not found.');
    return announcement;
  }

  private static counts(recipients: { emailStatus: string }[]) {
    const counts = { sent: 0, skipped: 0, failed: 0, pending: 0 };
    for (const { emailStatus } of recipients) {
      if (emailStatus in counts)
        counts[emailStatus as keyof typeof counts] += 1;
    }
    return counts;
  }

  async list() {
    const rows = await this.prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { recipients: { select: { emailStatus: true } } },
    });
    return rows.map(({ recipients, ...announcement }) => ({
      ...announcement,
      counts: AnnouncementsService.counts(recipients),
    }));
  }

  async findOne(id: string) {
    const row = await this.prisma.announcement.findUnique({
      where: { id },
      include: {
        recipients: {
          include: {
            thesisStudent: {
              select: { id: true, nim: true, name: true, email: true },
            },
          },
          orderBy: { thesisStudent: { nim: 'asc' } },
        },
      },
    });
    if (!row) throw new NotFoundException('Announcement not found.');
    const { recipients, ...announcement } = row;
    return {
      ...announcement,
      counts: AnnouncementsService.counts(recipients),
      recipients: recipients.map((recipient) => ({
        id: recipient.id,
        emailStatus: recipient.emailStatus,
        student: recipient.thesisStudent,
      })),
    };
  }

  async remove(id: string) {
    await this.findOneOrFail(id);
    await this.prisma.announcement.delete({ where: { id } });
    return { deleted: true };
  }
}
