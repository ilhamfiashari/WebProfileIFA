import { BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { ThesisStudentsService } from './thesis-students.service';

const DAY_MS = 24 * 60 * 60 * 1000;

async function buildWorkbookBuffer(
  rows: string[][],
  headers: string[] = ['NIM', 'NAMA', 'Judul TA'],
) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Mahasiswa');
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow(row);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe('ThesisStudentsService', () => {
  const prisma = {
    thesisStudent: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    thesisStudentRequest: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    thesisProgress: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    scheduleBooking: {
      count: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    plagiarismCheckRequest: {
      findMany: jest.fn(),
    },
    thesisApprovalLetter: {
      findMany: jest.fn(),
    },
    userSecurityEvent: {
      findMany: jest.fn(),
    },
    feedbackReport: {
      findMany: jest.fn(),
    },
    thesisDocument: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    // Other sources the notification bell reads.
    scheduleAvailabilityNotification: { findMany: jest.fn() },
    announcementRecipient: { findMany: jest.fn() },
    progressRevisionRequest: { findMany: jest.fn(), count: jest.fn() },
  };
  const mailer = {
    notifyAdminNewProgress: jest.fn().mockResolvedValue(undefined),
    notifyAdminProgressPendingReview: jest.fn().mockResolvedValue(undefined),
    notifyStudentReviewed: jest.fn().mockResolvedValue(undefined),
    notifyStudentNoActivity: jest.fn().mockResolvedValue(undefined),
    notifyAdminNewRegistrationRequest: jest.fn().mockResolvedValue(undefined),
    notifyStudentRequestApproved: jest.fn().mockResolvedValue(undefined),
    notifyStudentRequestRejected: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ThesisStudentsService(prisma as never, mailer as never);

  beforeEach(() => {
    jest.clearAllMocks();
    // findByEmail() falls back to this when the exact-match lookup misses,
    // to try auto-linking a never-set email — an empty candidate list keeps
    // that fallback a no-op for every test that isn't exercising it.
    prisma.thesisStudent.findMany.mockResolvedValue([]);
    // Registration-request tests default to "no existing student / no
    // pending request" so each test only needs to override the one branch
    // it's exercising.
    prisma.thesisStudent.findFirst.mockResolvedValue(null);
    prisma.thesisStudentRequest.findFirst.mockResolvedValue(null);
    // findAllWithProgress also reads each student's plagiarism-check count.
    prisma.plagiarismCheckRequest.findMany.mockResolvedValue([]);
    // ...and which students already have an approved proposal/final letter.
    prisma.thesisApprovalLetter.findMany.mockResolvedValue([]);
  });

  it('creates new students from valid rows', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    const buffer = await buildWorkbookBuffer([
      ['12345', 'Budi', 'Sistem Deteksi X'],
      ['67890', '', ''],
    ]);

    const summary = await service.importFromExcel(buffer);

    expect(summary).toEqual({ created: 2, skipped: 0, errors: [] });
    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: {
        nim: '12345',
        name: 'Budi',
        thesisTitle: 'Sistem Deteksi X',
        email: null,
      },
    });
    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: { nim: '67890', name: null, thesisTitle: null, email: null },
    });
  });

  it('imports the email column when present, normalized to lowercase', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    const buffer = await buildWorkbookBuffer(
      [['12345', 'Budi', 'Budi.12345@Student.itera.ac.id', 'Sistem Deteksi X']],
      ['NIM', 'NAMA', 'Email', 'Judul TA'],
    );

    await service.importFromExcel(buffer);

    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: {
        nim: '12345',
        name: 'Budi',
        thesisTitle: 'Sistem Deteksi X',
        email: 'budi.12345@student.itera.ac.id',
      },
    });
  });

  it('imports the student without an email when the email fails the NIM/domain rule, without skipping the row', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    const buffer = await buildWorkbookBuffer(
      [['12345', 'Budi', 'budi@example.com', 'Sistem Deteksi X']],
      ['NIM', 'NAMA', 'Email', 'Judul TA'],
    );

    const summary = await service.importFromExcel(buffer);

    expect(summary.created).toBe(1);
    expect(summary.errors[0]).toMatch(/tidak sesuai format/);
    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: {
        nim: '12345',
        name: 'Budi',
        thesisTitle: 'Sistem Deteksi X',
        email: null,
      },
    });
  });

  it('skips rows with an empty NIM and records the reason', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    const buffer = await buildWorkbookBuffer([
      ['', 'Tanpa NIM', 'Judul'],
      ['111', 'Ada NIM', 'Judul lain'],
    ]);

    const summary = await service.importFromExcel(buffer);

    expect(summary.created).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(summary.errors[0]).toContain('Baris 2');
  });

  it('skips rows with a non-numeric NIM and records the reason', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    const buffer = await buildWorkbookBuffer([
      ['TEST-ABC', 'Bukan Angka', 'Judul'],
      ['222', 'Ada NIM', 'Judul lain'],
    ]);

    const summary = await service.importFromExcel(buffer);

    expect(summary.created).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(summary.errors[0]).toContain('harus berupa angka');
  });

  it('never overwrites an existing student — skips instead, even with new values in the row', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      nim: '999',
      name: 'Nama Lama',
      thesisTitle: 'Judul Lama',
    });
    const buffer = await buildWorkbookBuffer([
      ['999', 'Nama Baru', 'Judul Baru'],
    ]);

    const summary = await service.importFromExcel(buffer);

    expect(summary.created).toBe(0);
    expect(summary.skipped).toBe(1);
    expect(summary.errors[0]).toContain('sudah terdaftar');
    expect(prisma.thesisStudent.update).not.toHaveBeenCalled();
  });

  it('rejects a workbook missing the NIM column', async () => {
    const buffer = await buildWorkbookBuffer(
      [['Budi', 'Judul']],
      ['Nama', 'Judul TA'],
    );

    await expect(service.importFromExcel(buffer)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('finds a student by normalized email', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    const found = await service.findByEmail(' Budi@Example.com ');

    expect(prisma.thesisStudent.findUnique).toHaveBeenCalledWith({
      where: { email: 'budi@example.com' },
    });
    expect(found.id).toBe('x1');
  });

  it('rejects findByEmail for an unregistered email', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);

    await expect(service.findByEmail('unknown@example.com')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('auto-links a real ITERA student email to a NIM imported without one', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null); // no exact email match yet
    prisma.thesisStudent.findMany.mockResolvedValue([
      { id: 'x9', nim: '122140081' },
    ]);
    prisma.thesisStudent.update.mockResolvedValue({
      id: 'x9',
      nim: '122140081',
      email: 'amanda.122140081@student.itera.ac.id',
    });

    const found = await service.findByEmail(
      'Amanda.122140081@Student.Itera.Ac.Id',
    );

    expect(prisma.thesisStudent.findMany).toHaveBeenCalledWith({
      where: { email: null },
      select: { id: true, nim: true },
    });
    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x9' },
      data: { email: 'amanda.122140081@student.itera.ac.id' },
    });
    expect(found.id).toBe('x9');
  });

  it('does not auto-link a non-ITERA-student email domain', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    prisma.thesisStudent.findMany.mockResolvedValue([
      { id: 'x9', nim: '122140081' },
    ]);

    await expect(
      service.findByEmail('amanda.122140081@gmail.com'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.thesisStudent.update).not.toHaveBeenCalled();
  });

  it('does not auto-link when no unclaimed NIM matches the email', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    prisma.thesisStudent.findMany.mockResolvedValue([
      { id: 'x1', nim: '999999999' },
    ]);

    await expect(
      service.findByEmail('amanda.122140081@student.itera.ac.id'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.thesisStudent.update).not.toHaveBeenCalled();
  });

  it('does not auto-link on an ambiguous match against more than one unclaimed NIM', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);
    // Contrived, but the point is: never guess when it's not exactly one.
    prisma.thesisStudent.findMany.mockResolvedValue([
      { id: 'x1', nim: '122140081' },
      { id: 'x2', nim: '140081' },
    ]);

    await expect(
      service.findByEmail('amanda.122140081@student.itera.ac.id'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.thesisStudent.update).not.toHaveBeenCalled();
  });

  describe('listCapstoneTeammates', () => {
    it('returns an empty list for an unregistered email', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(null);

      expect(
        await service.listCapstoneTeammates('unknown@example.com'),
      ).toEqual([]);
      expect(prisma.thesisStudent.findMany).not.toHaveBeenCalled();
    });

    it('returns an empty list for a Reguler caller', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        id: 'x1',
        scheme: 'Reguler',
      });

      expect(await service.listCapstoneTeammates('budi@example.com')).toEqual(
        [],
      );
      expect(prisma.thesisStudent.findMany).not.toHaveBeenCalled();
    });

    it('lists other Capstone students (name + NIM only), excluding the caller and finished students', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        id: 'x1',
        scheme: 'Capstone',
      });
      prisma.thesisStudent.findMany.mockResolvedValue([
        { nim: '121140002', name: 'Mate' },
      ]);

      const result = await service.listCapstoneTeammates(' Budi@Example.com ');

      expect(prisma.thesisStudent.findUnique).toHaveBeenCalledWith({
        where: { email: 'budi@example.com' },
      });
      expect(prisma.thesisStudent.findMany).toHaveBeenCalledWith({
        where: {
          scheme: 'Capstone',
          id: { not: 'x1' },
          status: { not: 'Selesai' },
          nim: { notIn: [] },
        },
        select: { nim: true, name: true },
        orderBy: { nim: 'asc' },
      });
      expect(result).toEqual([{ nim: '121140002', name: 'Mate' }]);
    });

    it('excludes NIMs listed in CAPSTONE_TEAMMATE_HIDDEN_NIMS (e.g. internal test accounts)', async () => {
      const original = process.env.CAPSTONE_TEAMMATE_HIDDEN_NIMS;
      process.env.CAPSTONE_TEAMMATE_HIDDEN_NIMS = ' 122128123 , 12114002 ';
      try {
        prisma.thesisStudent.findUnique.mockResolvedValue({
          id: 'x1',
          scheme: 'Capstone',
        });
        prisma.thesisStudent.findMany.mockResolvedValue([]);

        await service.listCapstoneTeammates('budi@example.com');

        expect(prisma.thesisStudent.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              nim: { notIn: ['122128123', '12114002'] },
            }),
          }),
        );
      } finally {
        process.env.CAPSTONE_TEAMMATE_HIDDEN_NIMS = original;
      }
    });
  });

  it('records the announcement acknowledgement timestamp', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });
    prisma.thesisStudent.update.mockResolvedValue({ id: 'x1' });

    const result = await service.acknowledgeAnnouncement('budi@example.com');

    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: { announcementAckAt: expect.any(Date) },
    });
    expect(result).toEqual({ success: true });
  });

  it('rejects acknowledging the announcement for an unregistered email', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);

    await expect(
      service.acknowledgeAnnouncement('unknown@example.com'),
    ).rejects.toThrow(BadRequestException);
  });

  it('lets an admin reset a student announcement acknowledgement', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'x1' });
    prisma.thesisStudent.update.mockResolvedValue({ id: 'x1' });

    const result = await service.resetAnnouncementAck('x1');

    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: { announcementAckAt: null },
    });
    expect(result).toEqual({ success: true });
  });

  it('lets a student update only their own name and thesis title', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });
    prisma.thesisStudent.update.mockResolvedValue({ id: 'x1' });

    await service.updateMyProfile({
      email: 'budi@example.com',
      name: '  Budi Baru  ',
      thesisTitle: '  Judul Baru  ',
    });

    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: { name: 'Budi Baru', thesisTitle: 'Judul Baru' },
    });
  });

  it('creates a progress entry tied to the student', async () => {
    prisma.scheduleBooking.findMany.mockResolvedValue([
      { id: 'booking-1', noShowAt: null },
    ]);
    prisma.thesisProgress.create.mockResolvedValue({ id: 'p1' });

    await service.addProgress('x1', {
      email: 'budi@example.com',
      date: '2026-09-16',
      notes: '  Sudah bab 1  ',
      driveLink: 'https://drive.google.com/file/x',
    });

    expect(prisma.thesisProgress.create).toHaveBeenCalledWith({
      data: {
        thesisStudentId: 'x1',
        date: new Date('2026-09-16T00:00:00.000Z'),
        notes: 'Sudah bab 1',
        driveLink: 'https://drive.google.com/file/x',
        // An ordinary booking carries no late-fill deadline.
        lateFillUntil: null,
      },
    });
  });

  it('notifies the admin by email when a student adds progress', async () => {
    prisma.scheduleBooking.findMany.mockResolvedValue([
      { id: 'booking-1', noShowAt: null },
    ]);
    prisma.thesisProgress.create.mockResolvedValue({
      id: 'p1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      notes: 'Sudah bab 1',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      name: 'Budi',
      nim: '12345',
    });

    await service.addProgress('x1', {
      email: 'budi@example.com',
      date: '2026-09-16',
      notes: 'Sudah bab 1',
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(mailer.notifyAdminNewProgress).toHaveBeenCalledWith({
      studentName: 'Budi',
      nim: '12345',
      date: '2026-09-16',
      notes: 'Sudah bab 1',
    });
  });

  it('lists progress entries ordered by most recent date first', async () => {
    prisma.thesisProgress.findMany.mockResolvedValue([]);

    await service.listProgress('x1');

    expect(prisma.thesisProgress.findMany).toHaveBeenCalledWith({
      where: { thesisStudentId: 'x1' },
      orderBy: { date: 'desc' },
      include: { documents: { select: { category: true } } },
    });
  });

  it('flattens the linked document into a category field on each progress entry', async () => {
    prisma.thesisProgress.findMany.mockResolvedValue([
      {
        id: 'p1',
        date: new Date('2026-09-09'),
        status: 'Disetujui',
        documents: [{ category: 'Bab II - Tinjauan Pustaka' }],
      },
      {
        id: 'p2',
        date: new Date('2026-09-07'),
        status: 'Perlu Revisi',
        documents: [],
      },
    ]);

    const result = await service.listProgress('x1');

    expect(result).toEqual([
      {
        id: 'p1',
        date: new Date('2026-09-09'),
        status: 'Disetujui',
        category: 'Bab II - Tinjauan Pustaka',
      },
      {
        id: 'p2',
        date: new Date('2026-09-07'),
        status: 'Perlu Revisi',
        category: null,
      },
    ]);
  });

  it('rejects a second progress entry on a date that already has one', async () => {
    prisma.scheduleBooking.findMany.mockResolvedValue([
      { id: 'booking-1', noShowAt: null },
    ]);
    prisma.thesisProgress.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.addProgress('x1', {
        email: 'budi@example.com',
        date: '2026-09-16',
      }),
    ).rejects.toThrow('Sudah ada progress');
  });

  it('rejects adding progress for a date with no bimbingan booking', async () => {
    prisma.scheduleBooking.findMany.mockResolvedValue([]);

    await expect(
      service.addProgress('x1', {
        email: 'budi@example.com',
        date: '2026-09-16',
      }),
    ).rejects.toThrow('belum terdaftar sebagai jadwal bimbingan');
    expect(prisma.thesisProgress.create).not.toHaveBeenCalled();
  });

  it('rejects adding progress for a date whose booking was auto-cancelled as a no-show', async () => {
    // No active booking, but an auto-cancelled one exists (and no late-fill
    // was ever granted for it).
    prisma.scheduleBooking.findMany.mockResolvedValue([
      { id: 'booking-1', noShowAt: new Date(), lateFillGrantedAt: null },
    ]);

    await expect(
      service.addProgress('x1', {
        email: 'budi@example.com',
        date: '2026-09-16',
      }),
    ).rejects.toThrow('sudah otomatis dibatalkan');
    expect(prisma.thesisProgress.create).not.toHaveBeenCalled();
  });

  it('rejects updating or deleting a progress entry owned by another student', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'someone-else',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.updateProgress('p1', {
        email: 'budi@example.com',
        notes: 'edit',
      }),
    ).rejects.toThrow(/not found/i);
    await expect(
      service.removeProgress('p1', 'budi@example.com'),
    ).rejects.toThrow(/not found/i);
    expect(prisma.thesisProgress.update).not.toHaveBeenCalled();
    expect(prisma.thesisProgress.delete).not.toHaveBeenCalled();
  });

  it('refuses to hand over another student progress file for download', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'someone-else',
      fileName: 'draft.pdf',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.getOwnProgressForDownload('p1', 'budi@example.com'),
    ).rejects.toThrow(/not found/i);
  });

  it('hands over a progress file to the student who owns it', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      fileName: 'draft.pdf',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    const progress = await service.getOwnProgressForDownload(
      'p1',
      'budi@example.com',
    );

    expect(progress.id).toBe('p1');
  });

  it('updates a progress entry owned by the requesting student', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });
    prisma.thesisProgress.update.mockResolvedValue({ id: 'p1', notes: 'edit' });

    await service.updateProgress('p1', {
      email: 'budi@example.com',
      notes: '  edit  ',
    });

    expect(prisma.thesisProgress.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { date: undefined, notes: 'edit', driveLink: undefined },
    });
    expect(prisma.scheduleBooking.findMany).not.toHaveBeenCalled();
  });

  it('rejects updating a progress entry that already has a dosen note', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      dosenNotes: 'Perbaiki bab 2',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.updateProgress('p1', {
        email: 'budi@example.com',
        notes: 'edit',
      }),
    ).rejects.toThrow('sudah diberi catatan dosen');
    expect(prisma.thesisProgress.update).not.toHaveBeenCalled();
  });

  it('rejects deleting a progress entry that already has a dosen note', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      dosenNotes: 'Perbaiki bab 2',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.removeProgress('p1', 'budi@example.com'),
    ).rejects.toThrow('sudah diberi catatan dosen');
    expect(prisma.thesisProgress.delete).not.toHaveBeenCalled();
  });

  it('rejects moving a progress entry to a date with no bimbingan booking', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });
    prisma.scheduleBooking.findMany.mockResolvedValue([]);

    await expect(
      service.updateProgress('p1', {
        email: 'budi@example.com',
        date: '2026-09-20',
      }),
    ).rejects.toThrow('belum terdaftar sebagai jadwal bimbingan');
    expect(prisma.thesisProgress.update).not.toHaveBeenCalled();
  });

  it('allows moving a progress entry to another date that is booked', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });
    prisma.scheduleBooking.findMany.mockResolvedValue([
      { id: 'booking-2', noShowAt: null },
    ]);
    prisma.thesisProgress.update.mockResolvedValue({ id: 'p1' });

    await service.updateProgress('p1', {
      email: 'budi@example.com',
      date: '2026-09-20',
    });

    expect(prisma.thesisProgress.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: {
        date: new Date('2026-09-20T00:00:00.000Z'),
        notes: undefined,
        driveLink: undefined,
      },
    });
  });

  it('deletes a progress entry owned by the requesting student', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await service.removeProgress('p1', 'budi@example.com');

    expect(prisma.thesisProgress.delete).toHaveBeenCalledWith({
      where: { id: 'p1' },
    });
  });

  it('sets milestone dates when creating a student', async () => {
    prisma.thesisStudent.create.mockResolvedValue({ id: 'x1' });

    await service.create({
      nim: '12345',
      proposalSeminarDone: true,
      proposalSeminarDate: '2026-08-01',
    } as never);

    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        proposalSeminarDone: true,
        proposalSeminarDate: new Date('2026-08-01T00:00:00.000Z'),
      }),
    });
  });

  it('rejects creating a student whose email does not contain the NIM or the right domain', () => {
    expect(() =>
      service.create({ nim: '12345', email: 'budi@gmail.com' } as never),
    ).toThrow(BadRequestException);
    expect(prisma.thesisStudent.create).not.toHaveBeenCalled();
  });

  it('creates a student whose email contains the NIM and ends with @student.itera.ac.id', async () => {
    prisma.thesisStudent.create.mockResolvedValue({ id: 'x1' });

    await service.create({
      nim: '12345',
      email: 'Budi.12345@Student.Itera.Ac.Id',
    } as never);

    expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'budi.12345@student.itera.ac.id',
      }),
    });
  });

  it('rejects changing a student email to one that fails the NIM/domain rule', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      nim: '12345',
      email: 'old@student.itera.ac.id',
    });

    await expect(
      service.update('x1', { email: 'budi@gmail.com' } as never),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.thesisStudent.update).not.toHaveBeenCalled();
  });

  it('allows resubmitting an existing (grandfathered) non-conforming email unchanged on update', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      nim: '12345',
      email: 'legacy@gmail.com',
    });
    prisma.thesisStudent.update.mockResolvedValue({ id: 'x1' });

    await service.update('x1', {
      email: 'legacy@gmail.com',
      notes: 'catatan baru',
    } as never);

    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: expect.objectContaining({
        email: 'legacy@gmail.com',
        notes: 'catatan baru',
      }),
    });
  });

  it('clears a milestone date when explicitly set to an empty value', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'x1' });
    prisma.thesisStudent.update.mockResolvedValue({ id: 'x1' });

    await service.update('x1', { finalExamDate: '' } as never);

    expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: expect.objectContaining({ finalExamDate: null }),
    });
  });

  it('lets admin set a status and note on a progress entry', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
    });
    prisma.thesisProgress.update.mockResolvedValue({
      id: 'p1',
      status: 'Disetujui',
    });

    await service.reviewProgress('p1', {
      status: 'Disetujui',
      dosenNotes: '  Bagus  ',
    });

    expect(prisma.thesisProgress.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { status: 'Disetujui', dosenNotes: 'Bagus' },
    });
  });

  it('notifies the student by email when a dosen reviews their progress', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
    });
    prisma.thesisProgress.update.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      name: 'Budi',
      nim: '12345',
      email: 'budi@student.itera.ac.id',
      notifyEmailEnabled: true,
    });

    await service.reviewProgress('p1', {
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(mailer.notifyStudentReviewed).toHaveBeenCalledWith({
      to: 'budi@student.itera.ac.id',
      studentName: 'Budi',
      date: '2026-09-16',
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
  });

  it('skips the review email when the student turned email notifications off', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
    });
    prisma.thesisProgress.update.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      name: 'Budi',
      nim: '12345',
      email: 'budi@student.itera.ac.id',
      notifyEmailEnabled: false,
    });

    await service.reviewProgress('p1', {
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(mailer.notifyStudentReviewed).not.toHaveBeenCalled();
  });

  it('skips the review email when the student has no email on file', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
    });
    prisma.thesisProgress.update.mockResolvedValue({
      id: 'p1',
      thesisStudentId: 'x1',
      date: new Date('2026-09-16T00:00:00.000Z'),
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      name: 'Budi',
      nim: '12345',
      email: null,
    });

    await service.reviewProgress('p1', {
      status: 'Disetujui',
      dosenNotes: 'Bagus',
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(mailer.notifyStudentReviewed).not.toHaveBeenCalled();
  });

  it('creates a document entry tied to the student', async () => {
    prisma.thesisDocument.create.mockResolvedValue({ id: 'd1' });

    await service.addDocument('x1', {
      email: 'budi@example.com',
      category: 'Bab I - Pendahuluan',
      title: 'Draft awal',
      driveLink: 'https://drive.google.com/file/x',
    });

    expect(prisma.thesisDocument.create).toHaveBeenCalledWith({
      data: {
        thesisStudentId: 'x1',
        thesisProgressId: null,
        category: 'Bab I - Pendahuluan',
        title: 'Draft awal',
        driveLink: 'https://drive.google.com/file/x',
      },
    });
  });

  it('links a document to the given progress entry when it belongs to the same student', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      thesisStudentId: 'x1',
    });
    prisma.thesisDocument.create.mockResolvedValue({ id: 'd1' });

    await service.addDocument('x1', {
      email: 'budi@example.com',
      category: 'Bab I - Pendahuluan',
      driveLink: 'https://drive.google.com/file/x',
      progressId: 'p1',
    } as never);

    expect(prisma.thesisDocument.create).toHaveBeenCalledWith({
      data: {
        thesisStudentId: 'x1',
        thesisProgressId: 'p1',
        category: 'Bab I - Pendahuluan',
        title: null,
        driveLink: 'https://drive.google.com/file/x',
      },
    });
  });

  it('does not link a document to a progress entry owned by someone else', async () => {
    prisma.thesisProgress.findUnique.mockResolvedValue({
      thesisStudentId: 'someone-else',
    });
    prisma.thesisDocument.create.mockResolvedValue({ id: 'd1' });

    await service.addDocument('x1', {
      email: 'budi@example.com',
      category: 'Bab I - Pendahuluan',
      driveLink: 'https://drive.google.com/file/x',
      progressId: 'p1',
    } as never);

    expect(prisma.thesisDocument.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ thesisProgressId: null }),
    });
  });

  it('rejects deleting a document owned by another student', async () => {
    prisma.thesisDocument.findUnique.mockResolvedValue({
      id: 'd1',
      thesisStudentId: 'someone-else',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.removeDocument('d1', 'budi@example.com'),
    ).rejects.toThrow(/not found/i);
    expect(prisma.thesisDocument.delete).not.toHaveBeenCalled();
  });

  it('deletes a document owned by the requesting student', async () => {
    prisma.thesisDocument.findUnique.mockResolvedValue({
      id: 'd1',
      thesisStudentId: 'x1',
      fileName: null,
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await service.removeDocument('d1', 'budi@example.com');

    expect(prisma.thesisDocument.delete).toHaveBeenCalledWith({
      where: { id: 'd1' },
    });
  });

  it('rejects deleting a document already linked to a recorded progress entry', async () => {
    prisma.thesisDocument.findUnique.mockResolvedValue({
      id: 'd1',
      thesisStudentId: 'x1',
      thesisProgressId: 'p1',
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'x1',
      email: 'budi@example.com',
    });

    await expect(
      service.removeDocument('d1', 'budi@example.com'),
    ).rejects.toThrow(/tidak bisa dihapus/);
    expect(prisma.thesisDocument.delete).not.toHaveBeenCalled();
  });

  describe('reviewDocument', () => {
    it('throws when the document does not exist', async () => {
      prisma.thesisDocument.findUnique.mockResolvedValue(null);

      await expect(
        service.reviewDocument('missing', { status: 'Disetujui' }),
      ).rejects.toThrow(/not found/i);
      expect(prisma.thesisDocument.update).not.toHaveBeenCalled();
    });

    it('sets status, trimmed notes, and reviewedAt', async () => {
      prisma.thesisDocument.findUnique.mockResolvedValue({ id: 'd1' });
      prisma.thesisDocument.update.mockResolvedValue({
        id: 'd1',
        status: 'Perlu Revisi',
        dosenNotes: 'Perbaiki bab 3.',
      });

      await service.reviewDocument('d1', {
        status: 'Perlu Revisi',
        dosenNotes: '  Perbaiki bab 3.  ',
      });

      expect(prisma.thesisDocument.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: {
          status: 'Perlu Revisi',
          dosenNotes: 'Perbaiki bab 3.',
          reviewedAt: expect.any(Date),
        },
      });
    });
  });

  describe('listDocumentsNeedingReview', () => {
    it('lists only documents still awaiting a first review', () => {
      service.listDocumentsNeedingReview();

      expect(prisma.thesisDocument.findMany).toHaveBeenCalledWith({
        where: { status: 'Menunggu' },
        include: { thesisStudent: { select: { nim: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findAllWithProgress', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const daysAgo = (days: number) => new Date(now - days * DAY_MS);

    it('flags a student whose latest progress is marked Perlu Revisi', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's1', nim: '1', name: 'Budi', createdAt: daysAgo(100) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          thesisStudentId: 's1',
          date: daysAgo(5),
          status: 'Perlu Revisi',
          notes: 'Perbaiki bab 2',
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);

      const [result] = await service.findAllWithProgress();

      expect(result.needsAttention).toBe(true);
      expect(result.attentionStatus).toBe('Revisi');
      expect(result.attentionNote).toBe('Perbaiki bab 2');
    });

    it('flags a student stuck at Bab I with fewer than 2 sessions and no activity in 2 months', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's2', nim: '2', name: 'Citra', createdAt: daysAgo(100) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p2',
          thesisStudentId: 's2',
          date: daysAgo(70),
          status: 'Disetujui',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([
        {
          thesisStudentId: 's2',
          category: 'Bab I - Pendahuluan',
          thesisProgressId: 'p2',
        },
      ]);

      const [result] = await service.findAllWithProgress();

      expect(result.percent).toBe(20);
      expect(result.bimbinganCount).toBe(1);
      expect(result.needsAttention).toBe(true);
      expect(result.attentionStatus).toBe('Terlambat');
    });

    it('does not flag a student with 2+ sessions even if stale and still at Bab I', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's3', nim: '3', name: 'Dedi', createdAt: daysAgo(100) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          thesisStudentId: 's3',
          date: daysAgo(70),
          status: 'Menunggu',
          notes: null,
        },
        {
          thesisStudentId: 's3',
          date: daysAgo(80),
          status: 'Menunggu',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([
        { thesisStudentId: 's3', category: 'Bab I - Pendahuluan' },
      ]);

      const [result] = await service.findAllWithProgress();

      expect(result.needsAttention).toBe(false);
    });

    it('counts only distinct approved chapters, not the highest chapter reached', async () => {
      // Only Bab II is approved here (Bab I was never submitted/approved) —
      // percent must be 20% (one chapter approved), not 40% as it would be
      // under a "reached chapter 2" sequential assumption.
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's4', nim: '4', name: 'Eka', createdAt: daysAgo(10) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p4',
          thesisStudentId: 's4',
          date: daysAgo(2),
          status: 'Disetujui',
          notes: null,
        },
        {
          id: 'p4b',
          thesisStudentId: 's4',
          date: daysAgo(5),
          status: 'Disetujui',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([
        {
          thesisStudentId: 's4',
          category: 'Bab II - Tinjauan Pustaka',
          thesisProgressId: 'p4',
        },
      ]);

      const [result] = await service.findAllWithProgress();

      expect(result.percent).toBe(20);
      expect(result.needsAttention).toBe(false);
    });

    it('does not double-count when the same chapter is approved more than once', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's5', nim: '5', name: 'Fajar', createdAt: daysAgo(10) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p5a',
          thesisStudentId: 's5',
          date: daysAgo(5),
          status: 'Disetujui',
          notes: null,
        },
        {
          id: 'p5b',
          thesisStudentId: 's5',
          date: daysAgo(2),
          status: 'Disetujui',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([
        {
          thesisStudentId: 's5',
          category: 'Bab I - Pendahuluan',
          thesisProgressId: 'p5a',
        },
        {
          thesisStudentId: 's5',
          category: 'Bab I - Pendahuluan',
          thesisProgressId: 'p5b',
        },
      ]);

      const [result] = await service.findAllWithProgress();

      expect(result.percent).toBe(20);
    });

    it('sums 20% per distinct approved chapter when a student has multiple approved', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's6', nim: '6', name: 'Gita', createdAt: daysAgo(10) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p6a',
          thesisStudentId: 's6',
          date: daysAgo(5),
          status: 'Disetujui',
          notes: null,
        },
        {
          id: 'p6b',
          thesisStudentId: 's6',
          date: daysAgo(2),
          status: 'Perlu Revisi',
          notes: null,
        },
        {
          id: 'p6c',
          thesisStudentId: 's6',
          date: daysAgo(1),
          status: 'Disetujui',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([
        {
          thesisStudentId: 's6',
          category: 'Bab I - Pendahuluan',
          thesisProgressId: 'p6a',
        },
        {
          thesisStudentId: 's6',
          category: 'Bab II - Tinjauan Pustaka',
          thesisProgressId: 'p6b',
        },
        {
          thesisStudentId: 's6',
          category: 'Bab III - Metodologi',
          thesisProgressId: 'p6c',
        },
      ]);

      const [result] = await service.findAllWithProgress();

      // Bab I approved (+20) and Bab III approved (+20) = 40%; Bab II is
      // still "Perlu Revisi" so it contributes nothing despite existing.
      expect(result.percent).toBe(40);
    });

    it('does not flag a student who had bimbingan recently', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's5', nim: '5', name: 'Fani', createdAt: daysAgo(100) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          thesisStudentId: 's5',
          date: daysAgo(10),
          status: 'Menunggu',
          notes: null,
        },
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);

      const [result] = await service.findAllWithProgress();

      expect(result.needsAttention).toBe(false);
    });

    it('flags a student with zero progress entries registered more than 2 months ago', async () => {
      prisma.thesisStudent.findMany.mockResolvedValue([
        { id: 's6', nim: '6', name: 'Gilang', createdAt: daysAgo(90) },
      ]);
      prisma.thesisProgress.findMany.mockResolvedValue([]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);

      const [result] = await service.findAllWithProgress();

      expect(result.bimbinganCount).toBe(0);
      expect(result.needsAttention).toBe(true);
      expect(result.attentionStatus).toBe('Terlambat');
    });
  });

  describe('checkAndSendNoActivityReminders', () => {
    it('emails and marks a student with zero progress registered over 8 weeks ago', async () => {
      const importedAt = new Date(Date.now() - 70 * 24 * 60 * 60 * 1000);
      prisma.thesisStudent.findMany.mockResolvedValue([
        {
          id: 's1',
          nim: '1',
          name: 'Budi',
          email: 'budi@student.itera.ac.id',
          createdAt: importedAt,
        },
      ]);

      const count = await service.checkAndSendNoActivityReminders();

      expect(count).toBe(1);
      expect(mailer.notifyStudentNoActivity).toHaveBeenCalledWith({
        to: 'budi@student.itera.ac.id',
        studentName: 'Budi',
        weeksSinceImport: 10,
      });
      expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
        where: { id: 's1' },
        data: { lastNoActivityReminderAt: expect.any(Date) },
      });
    });

    it('excludes students who already have at least one progress entry', async () => {
      // The `progressEntries: { none: { cancelledAt: null } }` filter is what
      // does this in real Prisma (an entry from a session the dosen cancelled
      // doesn't count) — this test locks in that the query is actually built
      // with that filter, since a mocked findMany can't enforce it itself.
      await service.checkAndSendNoActivityReminders();

      expect(prisma.thesisStudent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            progressEntries: { none: { cancelledAt: null } },
          }),
        }),
      );
    });

    it('queries for students never reminded or last reminded over 7 days ago', async () => {
      // The `OR` clause is what Prisma uses to exclude a student who was
      // already emailed within the last 7 days — assert it's built with
      // the right shape rather than re-implementing Prisma's filtering.
      prisma.thesisStudent.findMany.mockResolvedValue([]);

      await service.checkAndSendNoActivityReminders();

      const callArgs = prisma.thesisStudent.findMany.mock.calls[0][0];
      expect(callArgs.where.OR).toEqual([
        { lastNoActivityReminderAt: null },
        { lastNoActivityReminderAt: { lte: expect.any(Date) } },
      ]);
    });
  });

  describe('checkAndSendProgressPendingReviewReminder', () => {
    it('emails and marks entries filled in over 24h ago with no dosen notes yet', async () => {
      const filledAt = new Date(Date.now() - 30 * 60 * 60 * 1000);
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p1',
          date: new Date('2026-09-20T00:00:00.000Z'),
          notes: 'Sudah revisi Bab II',
          createdAt: filledAt,
          thesisStudent: { nim: '12345', name: 'Budi' },
        },
      ]);

      const count = await service.checkAndSendProgressPendingReviewReminder();

      expect(count).toBe(1);
      expect(mailer.notifyAdminProgressPendingReview).toHaveBeenCalledWith({
        entries: [
          {
            studentName: 'Budi',
            nim: '12345',
            date: '2026-09-20',
            notes: 'Sudah revisi Bab II',
          },
        ],
      });
      expect(prisma.thesisProgress.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p1'] } },
        data: { dosenReminderSentAt: expect.any(Date) },
      });
    });

    it('only queries unreviewed entries not yet reminded, at least 24h old', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([]);

      await service.checkAndSendProgressPendingReviewReminder();

      expect(prisma.thesisProgress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'Menunggu',
            dosenNotes: null,
            dosenReminderSentAt: null,
            createdAt: { lte: expect.any(Date) },
          },
        }),
      );
    });

    it('does nothing when there are no overdue entries', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([]);

      const count = await service.checkAndSendProgressPendingReviewReminder();

      expect(count).toBe(0);
      expect(mailer.notifyAdminProgressPendingReview).not.toHaveBeenCalled();
      expect(prisma.thesisProgress.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('submitRequest', () => {
    const dto = {
      nim: '121140104',
      name: 'Agus',
      email: 'agus.121140104@student.itera.ac.id',
      thesisTitle: 'Sistem Deteksi X',
      scheme: 'Reguler',
    };

    it('rejects an email/NIM that fails the student-email rule', async () => {
      await expect(
        service.submitRequest({ ...dto, email: 'agus@gmail.com' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.thesisStudentRequest.create).not.toHaveBeenCalled();
    });

    it('rejects when the email or NIM already belongs to a registered student', async () => {
      prisma.thesisStudent.findFirst.mockResolvedValue({ id: 's1' });

      await expect(service.submitRequest(dto)).rejects.toThrow(
        'Kamu sudah terdaftar sebagai mahasiswa bimbingan. Silakan login langsung.',
      );
      expect(prisma.thesisStudentRequest.create).not.toHaveBeenCalled();
    });

    it('rejects a duplicate submission while one is already pending', async () => {
      prisma.thesisStudentRequest.findFirst.mockResolvedValue({ id: 'r1' });

      await expect(service.submitRequest(dto)).rejects.toThrow(
        /sedang diproses/,
      );
      expect(prisma.thesisStudentRequest.create).not.toHaveBeenCalled();
    });

    it('creates a pending request and notifies the admin', async () => {
      prisma.thesisStudentRequest.create.mockResolvedValue({
        id: 'req-1',
        ...dto,
        status: 'Pending',
      });

      const result = await service.submitRequest(dto);

      expect(result).toEqual({ success: true, id: 'req-1' });
      expect(prisma.thesisStudentRequest.create).toHaveBeenCalledWith({
        data: {
          nim: dto.nim,
          name: dto.name,
          email: dto.email,
          thesisTitle: dto.thesisTitle,
          scheme: dto.scheme,
          status: 'Pending',
          // Defaults to Indonesian when the applicant didn't send a language.
          locale: 'id',
        },
      });
      expect(mailer.notifyAdminNewRegistrationRequest).toHaveBeenCalledWith({
        nim: dto.nim,
        name: dto.name,
        email: dto.email,
        thesisTitle: dto.thesisTitle,
      });
    });

    it('persists the scheme the applicant chose', async () => {
      prisma.thesisStudentRequest.create.mockResolvedValue({ id: 'req-1' });

      await service.submitRequest({ ...dto, scheme: 'Capstone' });

      expect(prisma.thesisStudentRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ scheme: 'Capstone' }),
        }),
      );
    });
  });

  describe('approveRequest', () => {
    const request = {
      id: 'req-1',
      nim: '121140104',
      name: 'Agus',
      email: 'agus.121140104@student.itera.ac.id',
      thesisTitle: 'Sistem Deteksi X',
      status: 'Pending',
    };

    it('throws if the request does not exist', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue(null);

      await expect(service.approveRequest('missing')).rejects.toThrow(
        'Permintaan pendaftaran "missing" tidak ditemukan',
      );
    });

    it('throws if the request was already reviewed', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue({
        ...request,
        status: 'Approved',
      });

      await expect(service.approveRequest(request.id)).rejects.toThrow(
        'Permintaan ini sudah diproses sebelumnya.',
      );
    });

    it('creates a new ThesisStudent, marks the request approved, and notifies the student', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue(request);
      prisma.thesisStudent.findFirst.mockResolvedValue(null);
      prisma.thesisStudent.create.mockResolvedValue({ id: 'stu-1' });

      const result = await service.approveRequest(request.id);

      expect(result).toEqual({ success: true });
      expect(prisma.thesisStudent.create).toHaveBeenCalledWith({
        data: {
          nim: request.nim,
          name: request.name,
          email: request.email,
          thesisTitle: request.thesisTitle,
        },
      });
      expect(prisma.thesisStudentRequest.update).toHaveBeenCalledWith({
        where: { id: request.id },
        data: {
          status: 'Approved',
          reviewedAt: expect.any(Date),
          resultingStudentId: 'stu-1',
        },
      });
      expect(mailer.notifyStudentRequestApproved).toHaveBeenCalledWith({
        to: request.email,
        studentName: request.name,
      });
    });

    it('carries the scheme the applicant chose onto the new ThesisStudent row', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue({
        ...request,
        scheme: 'Capstone',
      });
      prisma.thesisStudent.findFirst.mockResolvedValue(null);
      prisma.thesisStudent.create.mockResolvedValue({ id: 'stu-1' });

      await service.approveRequest(request.id);

      expect(prisma.thesisStudent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ scheme: 'Capstone' }),
        }),
      );
    });

    it("does not overwrite an existing student row's scheme with the request's", async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue({
        ...request,
        scheme: 'Capstone',
      });
      prisma.thesisStudent.findFirst.mockResolvedValue({
        id: 'stu-existing',
        name: 'Agus',
        email: request.email,
        thesisTitle: 'Judul lama',
        scheme: 'Reguler',
      });
      prisma.thesisStudent.update.mockResolvedValue({ id: 'stu-existing' });

      await service.approveRequest(request.id);

      expect(prisma.thesisStudent.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ scheme: 'Reguler' }),
        }),
      );
    });

    it('reuses an already-existing student row instead of erroring (race/duplicate)', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue(request);
      prisma.thesisStudent.findFirst.mockResolvedValue({
        id: 'stu-existing',
        name: null,
        email: request.email,
        thesisTitle: null,
      });
      prisma.thesisStudent.update.mockResolvedValue({ id: 'stu-existing' });

      const result = await service.approveRequest(request.id);

      expect(result).toEqual({ success: true });
      expect(prisma.thesisStudent.create).not.toHaveBeenCalled();
      expect(prisma.thesisStudent.update).toHaveBeenCalledWith({
        where: { id: 'stu-existing' },
        data: {
          name: request.name,
          email: request.email,
          thesisTitle: request.thesisTitle,
        },
      });
      expect(prisma.thesisStudentRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ resultingStudentId: 'stu-existing' }),
        }),
      );
    });
  });

  describe('rejectRequest', () => {
    const request = {
      id: 'req-1',
      nim: '121140104',
      name: 'Agus',
      email: 'agus.121140104@student.itera.ac.id',
      thesisTitle: 'Sistem Deteksi X',
      status: 'Pending',
    };

    it('marks the request rejected and notifies the student without a reason', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue(request);

      const result = await service.rejectRequest(request.id, {});

      expect(result).toEqual({ success: true });
      expect(prisma.thesisStudentRequest.update).toHaveBeenCalledWith({
        where: { id: request.id },
        data: {
          status: 'Rejected',
          reviewedAt: expect.any(Date),
          rejectionReason: null,
        },
      });
      expect(mailer.notifyStudentRequestRejected).toHaveBeenCalledWith({
        to: request.email,
        studentName: request.name,
        reason: null,
      });
    });

    it('includes a trimmed rejection reason when provided', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue(request);

      await service.rejectRequest(request.id, {
        reason: '  Data tidak lengkap  ',
      });

      expect(prisma.thesisStudentRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            rejectionReason: 'Data tidak lengkap',
          }),
        }),
      );
      expect(mailer.notifyStudentRequestRejected).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'Data tidak lengkap' }),
      );
    });

    it('throws if the request was already reviewed', async () => {
      prisma.thesisStudentRequest.findUnique.mockResolvedValue({
        ...request,
        status: 'Rejected',
      });

      await expect(service.rejectRequest(request.id, {})).rejects.toThrow(
        'Permintaan ini sudah diproses sebelumnya.',
      );
    });
  });

  describe('getMyNotifications', () => {
    const student = {
      id: 'stu-1',
      nim: '121140104',
      name: 'Agus',
      email: 'agus@student.itera.ac.id',
      lastNoActivityReminderAt: null as Date | null,
    };

    beforeEach(() => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student);
      prisma.thesisProgress.findMany.mockResolvedValue([]);
      prisma.scheduleBooking.findMany.mockResolvedValue([]);
      prisma.thesisStudentRequest.findMany.mockResolvedValue([]);
      prisma.plagiarismCheckRequest.findMany.mockResolvedValue([]);
      prisma.feedbackReport.findMany.mockResolvedValue([]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);
      prisma.scheduleAvailabilityNotification.findMany.mockResolvedValue([]);
      prisma.announcementRecipient.findMany.mockResolvedValue([]);
      prisma.progressRevisionRequest.findMany.mockResolvedValue([]);
      prisma.thesisApprovalLetter.findMany.mockResolvedValue([]);
      prisma.userSecurityEvent.findMany.mockResolvedValue([]);
    });

    it('returns an empty list when nothing recent happened', async () => {
      const result = await service.getMyNotifications(student.email);
      expect(result).toEqual({ count: 0, items: [] });
    });

    it('includes a reviewed progress entry', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([
        {
          id: 'p1',
          status: 'Selesai',
          dosenNotes: 'Bagus',
          updatedAt: new Date(),
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.count).toBe(1);
      expect(result.items[0]).toEqual(
        expect.objectContaining({
          id: 'progress-p1',
          kind: 'progress_reviewed',
        }),
      );
    });

    it('includes a fresh no-activity reminder', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        ...student,
        lastNoActivityReminderAt: new Date(),
      });

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: `no-activity-${student.id}`,
          kind: 'no_activity',
        }),
      );
    });

    it('ignores a stale no-activity reminder outside the 7-day window', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        ...student,
        lastNoActivityReminderAt: new Date(Date.now() - 30 * DAY_MS),
      });

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toEqual([]);
    });

    it('includes a cancelled (no-show) booking', async () => {
      prisma.scheduleBooking.findMany.mockImplementation(({ where }) => {
        if (where.noShowAt) {
          return Promise.resolve([
            {
              id: 'b1',
              date: new Date('2026-09-05T00:00:00.000Z'),
              noShowAt: new Date(),
              scheduleActivity: { title: 'Bimbingan Mingguan' },
            },
          ]);
        }
        return Promise.resolve([]);
      });

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'cancelled-b1',
          kind: 'booking_cancelled',
        }),
      );
    });

    it('includes a fill-riwayat (H-2) reminder', async () => {
      prisma.scheduleBooking.findMany.mockImplementation(({ where }) => {
        if (where.unfilledReminderSentAt) {
          return Promise.resolve([
            {
              id: 'b2',
              date: new Date('2026-09-05T00:00:00.000Z'),
              unfilledReminderSentAt: new Date(),
              scheduleActivity: { title: 'Bimbingan Mingguan' },
            },
          ]);
        }
        return Promise.resolve([]);
      });

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({ id: 'fill-b2', kind: 'fill_reminder' }),
      );
    });

    it('includes a session-ready (H-1) reminder', async () => {
      prisma.scheduleBooking.findMany.mockImplementation(({ where }) => {
        if (where.filledReminderSentAt) {
          return Promise.resolve([
            {
              id: 'b3',
              date: new Date('2026-09-05T00:00:00.000Z'),
              filledReminderSentAt: new Date(),
              scheduleActivity: { title: 'Bimbingan Mingguan' },
            },
          ]);
        }
        return Promise.resolve([]);
      });

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({ id: 'session-b3', kind: 'session_reminder' }),
      );
    });

    it('creates distinct bell items for multiple configured session reminders and target deadline on active bookings', async () => {
      const futureDate = new Date(Date.now() + 3 * DAY_MS);
      prisma.scheduleBooking.findMany.mockImplementation(({ where }) => {
        if (where.filledReminderSentAt) {
          return Promise.resolve([
            {
              id: 'b3',
              date: futureDate,
              filledReminderSentAt: new Date(),
              sessionRemindersSent: '[12,3]',
              scheduleActivity: {
                title: 'Bimbingan TA',
                startTime: '15:00',
                endTime: '16:00',
                exceptions: [],
              },
            },
          ]);
        }
        if (where.cancelledAt === null) {
          return Promise.resolve([
            {
              id: 'b4',
              date: futureDate,
              createdAt: new Date(),
              fillDeadlineHours: 12,
              addedByDosenAt: null,
              extraFillUntil: null,
              lateFillUntil: null,
              scheduleActivity: {
                title: 'Bimbingan Rutin',
                startTime: '15:00',
                endTime: '16:00',
                exceptions: [],
              },
            },
          ]);
        }
        return Promise.resolve([]);
      });
      prisma.scheduleAvailabilityNotification.findMany.mockResolvedValue([
        {
          id: 'av1',
          date: futureDate,
          title: 'Bimbingan Rutin',
          startTime: '15:00',
          endTime: '16:00',
          quota: 4,
          createdAt: new Date(),
          scheduleActivity: { fillDeadlineHours: 12, exceptions: [] },
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'session-b3-h12',
          kind: 'session_reminder',
        }),
      );
      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'session-b3-h3',
          kind: 'session_reminder',
        }),
      );
      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'fill-target-b4',
          kind: 'fill_reminder',
        }),
      );
      const avail = result.items.find(
        (item) => item.id === 'schedule-available-av1',
      );
      expect(avail?.message).toContain('H-12j');
    });

    it('includes a recently approved registration request', async () => {
      prisma.thesisStudentRequest.findMany.mockResolvedValue([
        { id: 'req-1', reviewedAt: new Date() },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'request-approved-req-1',
          kind: 'registration_approved',
        }),
      );
    });

    it('includes a reviewed plagiarism check', async () => {
      prisma.plagiarismCheckRequest.findMany.mockResolvedValue([
        {
          id: 'chk-1',
          status: 'Disetujui',
          dosenNotes: null,
          reviewedAt: new Date(),
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'plagiarism-chk-1',
          kind: 'plagiarism_reviewed',
        }),
      );
    });

    it('includes a feedback report whose status was just reviewed', async () => {
      prisma.feedbackReport.findMany.mockResolvedValue([
        {
          id: 'fb-1',
          type: 'Bug',
          status: 'Selesai',
          message: 'Tombol simpan tidak berfungsi.',
          reviewedAt: new Date(),
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'feedback-fb-1',
          kind: 'feedback_status_changed',
          title: 'Laporan Bug · Selesai',
          link: '/dashboard-mahasiswa/lapor',
        }),
      );
    });

    it('truncates a long feedback message', async () => {
      prisma.feedbackReport.findMany.mockResolvedValue([
        {
          id: 'fb-1',
          type: 'Saran Fitur',
          status: 'Ditinjau',
          message: 'x'.repeat(200),
          reviewedAt: new Date(),
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      const item = result.items.find((entry) => entry.id === 'feedback-fb-1');
      expect(item?.message).toHaveLength(121);
      expect(item?.message?.endsWith('…')).toBe(true);
    });

    it('includes a thesis document whose status was just reviewed', async () => {
      prisma.thesisDocument.findMany.mockResolvedValue([
        {
          id: 'doc-1',
          category: 'Bab III - Metodologi',
          status: 'Disetujui',
          dosenNotes: 'Sudah sesuai.',
          reviewedAt: new Date(),
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items).toContainEqual(
        expect.objectContaining({
          id: 'document-doc-1',
          kind: 'document_reviewed',
          title: 'Dokumen Bab III - Metodologi · Disetujui',
          message: 'Sudah sesuai.',
          link: '/dashboard-mahasiswa/dokumen',
        }),
      );
    });

    it('sorts every source together, most recent first', async () => {
      const older = new Date(Date.now() - 2 * DAY_MS);
      const newer = new Date(Date.now() - 1 * DAY_MS);
      prisma.thesisProgress.findMany.mockResolvedValue([
        { id: 'p1', status: 'Selesai', dosenNotes: null, updatedAt: older },
      ]);
      prisma.plagiarismCheckRequest.findMany.mockResolvedValue([
        {
          id: 'chk-1',
          status: 'Disetujui',
          dosenNotes: null,
          reviewedAt: newer,
        },
      ]);

      const result = await service.getMyNotifications(student.email);

      expect(result.items.map((item) => item.id)).toEqual([
        'plagiarism-chk-1',
        'progress-p1',
      ]);
    });
  });

  describe('stage label follows the real sessions', () => {
    const student = { id: 's1', createdAt: new Date('2026-01-01T00:00:00Z') };
    const entry = (id: string, status = 'Menunggu') => ({
      id,
      status,
      notes: null,
      date: new Date('2026-09-01T00:00:00Z'),
    });

    it('is "Belum Mulai" with no sessions at all', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);
      await expect(service.getMyInsight(student)).resolves.toMatchObject({
        stageLabel: 'Belum Mulai Bimbingan',
      });
    });

    it('is "Sedang Bimbingan" once there are sessions, even with no approved chapter', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([
        entry('p1'),
        entry('p2'),
      ]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);
      await expect(service.getMyInsight(student)).resolves.toMatchObject({
        percent: 0,
        stageLabel: 'Sedang Bimbingan',
      });
    });

    it('only counts sessions the dosen has not cancelled', async () => {
      prisma.thesisProgress.findMany.mockResolvedValue([]);
      prisma.thesisDocument.findMany.mockResolvedValue([]);
      await service.getMyInsight(student);
      expect(prisma.thesisProgress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { thesisStudentId: 's1', cancelledAt: null },
        }),
      );
    });
  });

  describe('hybrid schedule rows and the admin bell', () => {
    const DAY = new Date('2026-09-07T00:00:00.000Z');
    const stamp = new Date('2026-09-02T00:00:00.000Z');
    let seq = 0;
    const activity = (extra: Record<string, unknown> = {}) => ({
      id: 'act-h',
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      startTime: '11:00',
      endTime: '13:00',
      location: 'Ruang 1',
      quota: 2,
      asyncQuota: 3,
      exceptions: [] as Record<string, unknown>[],
      ...extra,
    });
    const booking = (
      id: string,
      seatMode: string | null,
      extra: Record<string, unknown> = {},
      act = activity(),
    ) => ({
      id,
      date: DAY,
      thesisStudentId: `stu-${id}`,
      scheduleActivityId: 'act-h',
      createdAt: new Date(Date.UTC(2026, 8, 1, 0, 0, seq++)),
      seatMode,
      seatModeChangedAt: null as Date | null,
      cancelledAt: null,
      noShowAt: null,
      cancelledReason: null,
      addedByDosenAt: null,
      thesisStudent: { name: `Name ${id}`, nim: id, scheme: null },
      scheduleActivity: act,
      ...extra,
    });

    describe('schedule rows (getAllBookings)', () => {
      const rows = async (bookings: ReturnType<typeof booking>[]) => {
        prisma.scheduleBooking.findMany.mockResolvedValue(bookings);
        prisma.thesisProgress.findMany.mockResolvedValue([]);
        prisma.thesisDocument.findMany.mockResolvedValue([]);
        const result = await service.getAllBookings();
        return new Map(result.map((r) => [r.bookingId, r]));
      };

      it('numbers each hybrid mode on its own and returns that mode quota', async () => {
        const result = await rows([
          booking('a1', 'async'),
          booking('l1', 'sync_luring'),
          booking('a2', 'async'),
          booking('l2', 'sync_luring'),
        ]);

        expect(result.get('a1')).toMatchObject({
          order: 1,
          quota: 3,
          seatMode: 'async',
          bimbinganMode: 'hybrid',
        });
        expect(result.get('a2')).toMatchObject({ order: 2, quota: 3 });
        expect(result.get('l1')).toMatchObject({
          order: 1,
          quota: 2,
          seatMode: 'sync_luring',
        });
        expect(result.get('l2')).toMatchObject({ order: 2, quota: 2 });
      });

      it('leaves no-show, cancelled and dosen-added rows out of the count and gives them order 0', async () => {
        const result = await rows([
          booking('x1', 'async', { noShowAt: stamp }),
          booking('x2', 'async', { cancelledAt: stamp }),
          booking('x3', 'async', { addedByDosenAt: stamp }),
          booking('a1', 'async'),
        ]);

        expect(result.get('x1')).toMatchObject({ order: 0, noShow: true });
        expect(result.get('x2')).toMatchObject({ order: 0, cancelled: true });
        expect(result.get('x3')).toMatchObject({ order: 0, extra: true });
        expect(result.get('a1')?.order).toBe(1);
      });

      it('ranks a booking that switched into async after an earlier async booking', async () => {
        const result = await rows([
          booking('late', 'async', {
            createdAt: new Date('2026-08-30T00:00:00.000Z'),
            seatModeChangedAt: new Date('2026-09-02T00:00:00.000Z'),
          }),
          booking('early', 'async', {
            createdAt: new Date('2026-09-01T00:00:00.000Z'),
          }),
        ]);

        expect(result.get('early')?.order).toBe(1);
        expect(result.get('late')?.order).toBe(2);
      });

      it('orders equal createdAt by id', async () => {
        const same = new Date('2026-09-01T00:00:00.000Z');
        const result = await rows([
          booking('zz', 'async', { createdAt: same }),
          booking('aa', 'async', { createdAt: same }),
        ]);

        expect(result.get('aa')?.order).toBe(1);
        expect(result.get('zz')?.order).toBe(2);
      });

      it('numbers a non-hybrid slot as one list, ignoring a stale seat mode', async () => {
        const plain = activity({ bimbinganMode: 'sync_luring' });
        const result = await rows([
          booking('p1', null, {}, plain),
          booking('p2', 'async', {}, plain),
        ]);

        expect(result.get('p1')).toMatchObject({
          order: 1,
          quota: 2,
          seatMode: null,
          bimbinganMode: 'sync_luring',
        });
        expect(result.get('p2')).toMatchObject({ order: 2, seatMode: null });
      });

      it('keeps slots of different dates apart and applies an exception quota', async () => {
        const later = new Date('2026-09-14T00:00:00.000Z');
        const withException = activity({
          exceptions: [{ date: later, quota: 9, asyncQuota: 8 }],
        });
        const result = await rows([
          booking('a1', 'async', {}, withException),
          booking('a2', 'async', { date: later }, withException),
        ]);

        expect(result.get('a1')).toMatchObject({ order: 1, quota: 3 });
        expect(result.get('a2')).toMatchObject({ order: 1, quota: 8 });
      });
    });

    describe('listBookingsForAdmin', () => {
      beforeEach(() => {
        prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'stu-1' });
        prisma.thesisProgress.findMany.mockResolvedValue([]);
      });

      it('returns the session mode and the effective seat mode', async () => {
        prisma.scheduleBooking.findMany.mockResolvedValue([
          booking('h1', 'async'),
          booking(
            'p1',
            'async',
            {},
            activity({ bimbinganMode: 'sync_daring' }),
          ),
        ]);

        const rows = await service.listBookingsForAdmin('stu-1');

        expect(rows[0]).toMatchObject({
          bimbinganMode: 'hybrid',
          seatMode: 'async',
        });
        expect(rows[1]).toMatchObject({
          bimbinganMode: 'sync_daring',
          seatMode: null,
        });
      });
    });

    describe('getNotifications', () => {
      beforeEach(() => {
        prisma.scheduleBooking.count.mockResolvedValue(0);
        prisma.thesisProgress.count.mockResolvedValue(0);
        prisma.thesisProgress.findMany.mockResolvedValue([]);
        prisma.progressRevisionRequest.count.mockResolvedValue(0);
        prisma.progressRevisionRequest.findMany.mockResolvedValue([]);
      });
      const loadSwitches = (switches: ReturnType<typeof booking>[]) =>
        prisma.scheduleBooking.findMany.mockImplementation(
          (args: { where: { seatModeChangedAt?: unknown } }) =>
            Promise.resolve(args.where.seatModeChangedAt ? switches : []),
        );

      it('lists recent mode switches with from as the opposite of to', async () => {
        const changed = new Date(Date.now() - 60 * 1000);
        loadSwitches([
          booking('b1', 'async', { seatModeChangedAt: changed }),
          booking('b2', 'sync_luring', { seatModeChangedAt: changed }),
        ]);

        const result = await service.getNotifications();

        expect(result.modeSwitches).toEqual([
          {
            bookingId: 'b1',
            studentId: 'stu-b1',
            studentName: 'Name b1',
            date: '2026-09-07',
            activityId: 'act-h',
            from: 'sync_luring',
            to: 'async',
            changedAt: changed,
          },
          expect.objectContaining({
            bookingId: 'b2',
            from: 'async',
            to: 'sync_luring',
          }),
        ]);
      });

      it('queries only hybrid Bimbingan changed inside the window, newest first, at most 20', async () => {
        loadSwitches([]);
        const before = Date.now();

        await service.getNotifications();

        const call = prisma.scheduleBooking.findMany.mock.calls
          .map(([args]) => args)
          .find((args) => args.where.seatModeChangedAt);
        expect(call).toMatchObject({
          where: {
            scheduleActivity: {
              category: 'Bimbingan',
              bimbinganMode: 'hybrid',
            },
          },
          orderBy: { seatModeChangedAt: 'desc' },
          take: 20,
        });
        const gte = call.where.seatModeChangedAt.gte as Date;
        expect(before - gte.getTime()).toBeGreaterThanOrEqual(
          7 * DAY_MS - 1000,
        );
        expect(before - gte.getTime()).toBeLessThanOrEqual(7 * DAY_MS + 1000);
      });

      it('is empty when nobody switched', async () => {
        loadSwitches([]);

        const result = await service.getNotifications();

        expect(result.modeSwitches).toEqual([]);
      });
    });
  });
});
