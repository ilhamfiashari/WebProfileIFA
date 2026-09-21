import { BadRequestException } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';

type Student = {
  email: string | null;
  name: string | null;
  nim: string;
  locale: string;
  notifyEmailEnabled: boolean;
};

function setup(
  options: { pending?: { id: string; thesisStudent: Student }[] } = {},
) {
  const prisma = {
    thesisStudent: { findMany: jest.fn() },
    announcement: {
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: object }) =>
          Promise.resolve({ id: 'ann1', ...data }),
        ),
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    },
    announcementRecipient: {
      findMany: jest.fn().mockResolvedValue(options.pending ?? []),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
  };
  const mailer = {
    notifyStudentAnnouncement: jest.fn().mockResolvedValue(true),
  };
  const service = new AnnouncementsService(prisma as never, mailer as never);
  return { prisma, mailer, service };
}

const base = { title: 'Hello', body: 'Body', audience: 'all' as const };

describe('AnnouncementsService', () => {
  describe('create', () => {
    it('addresses every active student for audience "all", never finished ones', async () => {
      const { prisma, service } = setup();
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's1' },
        { id: 's2' },
      ]);
      await service.create(base);
      expect(prisma.thesisStudent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: { not: 'Selesai' } } }),
      );
      expect(prisma.announcement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          recipientCount: 2,
          recipients: {
            create: [{ thesisStudentId: 's1' }, { thesisStudentId: 's2' }],
          },
        }),
      });
    });

    it('needs at least one selected student', async () => {
      const { service } = setup();
      await expect(
        service.create({ ...base, audience: 'selected', studentIds: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a selection that includes unknown students', async () => {
      const { prisma, service } = setup();
      prisma.thesisStudent.findMany.mockResolvedValue([{ id: 's1' }]);
      await expect(
        service.create({
          ...base,
          audience: 'selected',
          studentIds: ['s1', 'ghost'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.announcement.create).not.toHaveBeenCalled();
    });

    it('refuses to send to nobody', async () => {
      const { prisma, service } = setup();
      prisma.thesisStudent.findMany.mockResolvedValue([]);
      await expect(service.create(base)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('deliver', () => {
    const student = (overrides: Partial<Student> = {}): Student => ({
      email: 'a@student.itera.ac.id',
      name: 'Ada',
      nim: '1',
      locale: 'en',
      notifyEmailEnabled: true,
      ...overrides,
    });

    it('emails opted-in students in their own language', async () => {
      const { prisma, mailer, service } = setup({
        pending: [{ id: 'r1', thesisStudent: student() }],
      });
      prisma.announcement.findUnique.mockResolvedValue({
        id: 'ann1',
        title: 'T',
        body: 'B',
        urgent: false,
      });
      await service.deliver('ann1');
      expect(mailer.notifyStudentAnnouncement).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'a@student.itera.ac.id',
          locale: 'en',
          urgent: false,
        }),
      );
      expect(prisma.announcementRecipient.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { emailStatus: 'sent' },
      });
      expect(prisma.announcement.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'sent' }),
        }),
      );
    });

    it('respects a student who turned email off — unless the announcement is urgent', async () => {
      const optedOut = student({ notifyEmailEnabled: false });
      const normal = setup({
        pending: [{ id: 'r1', thesisStudent: optedOut }],
      });
      normal.prisma.announcement.findUnique.mockResolvedValue({
        id: 'a',
        title: 'T',
        body: 'B',
        urgent: false,
      });
      await normal.service.deliver('a');
      expect(normal.mailer.notifyStudentAnnouncement).not.toHaveBeenCalled();
      expect(normal.prisma.announcementRecipient.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { emailStatus: 'skipped' },
      });

      const urgent = setup({
        pending: [{ id: 'r2', thesisStudent: optedOut }],
      });
      urgent.prisma.announcement.findUnique.mockResolvedValue({
        id: 'b',
        title: 'T',
        body: 'B',
        urgent: true,
      });
      await urgent.service.deliver('b');
      expect(urgent.mailer.notifyStudentAnnouncement).toHaveBeenCalled();
    });

    it('marks students without an address as skipped and failed sends as failed', async () => {
      const { prisma, mailer, service } = setup({
        pending: [
          { id: 'r1', thesisStudent: student({ email: null }) },
          { id: 'r2', thesisStudent: student() },
        ],
      });
      mailer.notifyStudentAnnouncement.mockResolvedValue(false);
      prisma.announcement.findUnique.mockResolvedValue({
        id: 'a',
        title: 'T',
        body: 'B',
        urgent: false,
      });
      await service.deliver('a');
      expect(prisma.announcementRecipient.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { emailStatus: 'skipped' },
      });
      expect(prisma.announcementRecipient.update).toHaveBeenCalledWith({
        where: { id: 'r2' },
        data: { emailStatus: 'failed' },
      });
    });

    it('does not run the same delivery twice at once', async () => {
      const { prisma, service } = setup();
      let release: () => void = () => undefined;
      prisma.announcement.findUnique.mockReturnValue(
        new Promise((resolve) => {
          release = () => resolve(null);
        }),
      );
      const first = service.deliver('a');
      await service.deliver('a');
      expect(prisma.announcement.findUnique).toHaveBeenCalledTimes(1);
      release();
      await first;
    });
  });
});
