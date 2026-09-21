import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProgressRevisionsService } from './progress-revisions.service';

const student = {
  id: 's1',
  nim: '1',
  name: 'Ada',
  email: 'a@student.itera.ac.id',
  locale: 'id',
  notifyEmailEnabled: true,
};

const reviewed = {
  id: 'p1',
  thesisStudentId: 's1',
  date: new Date('2026-09-10T00:00:00.000Z'),
  notes: 'old notes',
  driveLink: 'https://drive.google.com/old',
  status: 'Disetujui',
  dosenNotes: 'ok',
  lateFillUntil: null as Date | null,
};

function setup(progress: Partial<typeof reviewed> | null = reviewed) {
  const tx = {
    progressRevisionRequest: {
      count: jest.fn().mockResolvedValue(0),
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: object }) =>
          Promise.resolve({ id: 'r1', ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    thesisProgress: { update: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    thesisProgress: {
      findUnique: jest
        .fn()
        .mockResolvedValue(progress && { ...reviewed, ...progress }),
    },
    progressRevisionRequest: { updateMany: jest.fn(), findMany: jest.fn() },
    $transaction: jest
      .fn()
      .mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const students = { findByEmail: jest.fn().mockResolvedValue(student) };
  const mailer = {
    notifyAdminRevisionRequest: jest.fn().mockResolvedValue(undefined),
    notifyStudentRevisionDecided: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ProgressRevisionsService(
    prisma as never,
    students as never,
    mailer as never,
  );
  return { tx, prisma, students, mailer, service };
}

const request = {
  reason: 'Link Drive salah',
  driveLink: 'https://drive.google.com/new',
};

describe('ProgressRevisionsService', () => {
  describe('create', () => {
    it('stores only what changed and tells the supervisor', async () => {
      const { tx, mailer, service } = setup();
      await service.create('p1', student.email, request);
      expect(tx.progressRevisionRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          proposedDriveLink: 'https://drive.google.com/new',
          proposedNotes: null,
          thesisStudentId: 's1',
        }),
      });
      expect(mailer.notifyAdminRevisionRequest).toHaveBeenCalled();
    });

    it("treats someone else's entry as not found", async () => {
      const { service } = setup({ thesisStudentId: 'other' });
      await expect(
        service.create('p1', student.email, request),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('sends the student to edit directly while the entry is still unreviewed', async () => {
      const { service } = setup({ status: 'Menunggu', dosenNotes: null });
      await expect(
        service.create('p1', student.email, request),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("refuses once a late entry's 24 hours are over", async () => {
      const { service } = setup({ lateFillUntil: new Date(Date.now() - 1000) });
      await expect(
        service.create('p1', student.email, request),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('requires an actual change', async () => {
      const { service } = setup();
      await expect(
        service.create('p1', student.email, {
          reason: 'tidak ada perubahan',
          notes: 'old notes',
          driveLink: 'https://drive.google.com/old',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('allows one open request per entry', async () => {
      const { tx, service } = setup();
      tx.progressRevisionRequest.count.mockResolvedValue(1);
      await expect(
        service.create('p1', student.email, request),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.progressRevisionRequest.create).not.toHaveBeenCalled();
    });
  });

  describe('decide', () => {
    const pending = {
      id: 'r1',
      thesisProgressId: 'p1',
      proposedNotes: null,
      proposedDriveLink: 'https://drive.google.com/new',
      progress: reviewed,
      thesisStudent: student,
    };

    it('applies an approved change and puts the entry back in review', async () => {
      const { tx, mailer, service } = setup();
      tx.progressRevisionRequest.findUniqueOrThrow.mockResolvedValue(pending);
      await service.decide('r1', { decision: 'Disetujui', dosenNotes: 'oke' });
      expect(tx.thesisProgress.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { driveLink: 'https://drive.google.com/new', status: 'Menunggu' },
      });
      expect(mailer.notifyStudentRevisionDecided).toHaveBeenCalledWith(
        expect.objectContaining({ approved: true, dosenNotes: 'oke' }),
      );
    });

    it('leaves the entry alone when declined', async () => {
      const { tx, mailer, service } = setup();
      tx.progressRevisionRequest.findUniqueOrThrow.mockResolvedValue(pending);
      await service.decide('r1', { decision: 'Ditolak' });
      expect(tx.thesisProgress.update).not.toHaveBeenCalled();
      expect(mailer.notifyStudentRevisionDecided).toHaveBeenCalledWith(
        expect.objectContaining({ approved: false }),
      );
    });

    it('decides a request only once', async () => {
      const { tx, service } = setup();
      tx.progressRevisionRequest.updateMany.mockResolvedValue({ count: 0 });
      tx.progressRevisionRequest.findUnique.mockResolvedValue({ id: 'r1' });
      await expect(
        service.decide('r1', { decision: 'Disetujui' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.thesisProgress.update).not.toHaveBeenCalled();
    });

    it('404s on an unknown request', async () => {
      const { tx, service } = setup();
      tx.progressRevisionRequest.updateMany.mockResolvedValue({ count: 0 });
      tx.progressRevisionRequest.findUnique.mockResolvedValue(null);
      await expect(
        service.decide('nope', { decision: 'Disetujui' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('does not email a student who turned email off', async () => {
      const { tx, mailer, service } = setup();
      tx.progressRevisionRequest.findUniqueOrThrow.mockResolvedValue({
        ...pending,
        thesisStudent: { ...student, notifyEmailEnabled: false },
      });
      await service.decide('r1', { decision: 'Ditolak' });
      expect(mailer.notifyStudentRevisionDecided).not.toHaveBeenCalled();
    });
  });
});
