import { BadRequestException } from '@nestjs/common';
import { ScheduleActivitiesService } from './schedule-activities.service';

describe('ScheduleActivitiesService', () => {
  // Many cases book the week of 7 Sep 2026. Pin "now" just before it so the
  // suite doesn't start failing the day that date is in the past. Only Date is
  // faked; timers, promises and ticks stay real.
  beforeAll(() => {
    jest.useFakeTimers({
      now: new Date('2026-09-01T03:00:00.000Z'),
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  const prisma = {
    scheduleActivity: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    scheduleBooking: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    thesisStudent: {
      findUnique: jest.fn(),
    },
    thesisProgress: {
      findUnique: jest.fn(),
    },
    scheduleBookingInvite: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const mailer = {
    notifyAdminMissingQuota: jest.fn().mockResolvedValue(undefined),
    notifyStudentGroupInvite: jest.fn().mockResolvedValue(undefined),
    notifyStudentGroupInviteResponse: jest.fn().mockResolvedValue(undefined),
  };
  const thesisStudentsService = {
    getNextChapterToPrepare: jest.fn().mockResolvedValue(null),
  };
  const service = new ScheduleActivitiesService(
    prisma as never,
    mailer as never,
    thesisStudentsService as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    // Sensible defaults for the no-show-lockout and weekly-limit checks in
    // selfBook() — tests that care override these explicitly.
    prisma.scheduleBooking.findFirst.mockResolvedValue(null);
    prisma.scheduleBooking.count.mockResolvedValue(0);
  });

  it('expands a Wednesday activity into exactly 16 weekly occurrences', async () => {
    prisma.scheduleActivity.findMany.mockResolvedValue([
      {
        id: 'schedule-rapat-prodi',
        title: 'Rapat Prodi',
        category: 'Rapat',
        dayOfWeek: 3,
        startTime: '10:10',
        endTime: '12:30',
        className: null,
        location: null,
        startDate: new Date('2026-08-31T00:00:00.000Z'),
        recurrenceWeeks: 16,
        order: 1,
        published: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        quota: null,
        exceptions: [],
        bookings: [],
      },
    ]);

    const events = await service.findPublishedOccurrences(
      '2026-08-01',
      '2027-01-01',
    );

    expect(events).toHaveLength(16);
    expect(events[0].start).toBe('2026-09-02T10:10:00+07:00');
    expect(events[15].start).toBe('2026-12-16T10:10:00+07:00');
  });

  it('skips occurrences that fall on an excluded date', async () => {
    prisma.scheduleActivity.findMany.mockResolvedValue([
      {
        id: 'schedule-bimbingan-senin',
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        dayOfWeek: 1,
        startTime: '11:00',
        endTime: '13:00',
        className: null,
        location: null,
        startDate: new Date('2026-08-31T00:00:00.000Z'),
        recurrenceWeeks: 16,
        order: 1,
        published: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        quota: null,
        exceptions: [
          { date: new Date('2026-09-07T00:00:00.000Z'), cancelled: true },
        ],
        bookings: [],
      },
    ]);

    const events = await service.findPublishedOccurrences(
      '2026-08-01',
      '2027-01-01',
    );

    expect(events).toHaveLength(15);
    expect(events.some((event) => event.start.startsWith('2026-09-07'))).toBe(
      false,
    );
  });

  it('applies a per-date override without affecting other occurrences', async () => {
    prisma.scheduleActivity.findMany.mockResolvedValue([
      {
        id: 'schedule-bimbingan-senin',
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        dayOfWeek: 1,
        startTime: '11:00',
        endTime: '13:00',
        className: null,
        location: null,
        startDate: new Date('2026-08-31T00:00:00.000Z'),
        recurrenceWeeks: 16,
        order: 1,
        published: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        quota: null,
        exceptions: [
          {
            date: new Date('2026-09-07T00:00:00.000Z'),
            cancelled: false,
            title: 'Bimbingan Mahasiswa (Ruang Ganti)',
            category: null,
            startTime: '14:00',
            endTime: '15:00',
            className: null,
            location: 'GK2 101',
            quota: null,
          },
        ],
        bookings: [],
      },
    ]);

    const events = await service.findPublishedOccurrences(
      '2026-08-01',
      '2027-01-01',
    );

    expect(events).toHaveLength(16);
    const overridden = events.find((event) =>
      event.start.startsWith('2026-09-07'),
    );
    expect(overridden).toMatchObject({
      title: 'Bimbingan Mahasiswa (Ruang Ganti)',
      category: 'Bimbingan',
      location: 'GK2 101',
      start: '2026-09-07T14:00:00+07:00',
      end: '2026-09-07T15:00:00+07:00',
    });
    const untouched = events.find((event) =>
      event.start.startsWith('2026-09-14'),
    );
    expect(untouched).toMatchObject({
      title: 'Bimbingan Mahasiswa',
      start: '2026-09-14T11:00:00+07:00',
    });
  });

  it('reflects the default quota and a per-date override with booked counts', async () => {
    prisma.scheduleActivity.findMany.mockResolvedValue([
      {
        id: 'schedule-bimbingan-senin',
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        dayOfWeek: 1,
        startTime: '11:00',
        endTime: '13:00',
        className: null,
        location: null,
        startDate: new Date('2026-08-31T00:00:00.000Z'),
        recurrenceWeeks: 16,
        order: 1,
        published: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        quota: 3,
        exceptions: [
          {
            date: new Date('2026-09-14T00:00:00.000Z'),
            cancelled: false,
            quota: 1,
          },
        ],
        bookings: [
          { date: new Date('2026-09-07T00:00:00.000Z') },
          { date: new Date('2026-09-07T00:00:00.000Z') },
          { date: new Date('2026-09-14T00:00:00.000Z') },
        ],
      },
    ]);

    const events = await service.findPublishedOccurrences(
      '2026-08-01',
      '2027-01-01',
    );

    const week1 = events.find((event) => event.start.startsWith('2026-09-07'));
    expect(week1).toMatchObject({ quota: 3, bookedCount: 2 });
    const week2 = events.find((event) => event.start.startsWith('2026-09-14'));
    expect(week2).toMatchObject({ quota: 1, bookedCount: 1 });
    const week3 = events.find((event) => event.start.startsWith('2026-09-21'));
    expect(week3).toMatchObject({ quota: 3, bookedCount: 0 });
  });

  it('adds a booking when the effective quota still has room', async () => {
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: 2,
      exceptions: [],
      bookings: [{ date: new Date('2026-09-07T00:00:00.000Z') }],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-1' });

    await service.addBooking('schedule-bimbingan-senin', {
      date: '2026-09-07',
      thesisStudentId: 'student-2',
    });

    expect(prisma.scheduleBooking.create).toHaveBeenCalledWith({
      data: {
        scheduleActivityId: 'schedule-bimbingan-senin',
        date: new Date('2026-09-07T00:00:00.000Z'),
        thesisStudentId: 'student-2',
      },
      include: { thesisStudent: true },
    });
  });

  it('rejects a booking once the effective quota is full', async () => {
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: 1,
      exceptions: [],
      bookings: [{ date: new Date('2026-09-07T00:00:00.000Z') }],
    });

    await expect(
      service.addBooking('schedule-bimbingan-senin', {
        date: '2026-09-07',
        thesisStudentId: 'student-2',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('never rejects a booking when quota is unset (unlimited)', async () => {
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: null,
      exceptions: [],
      bookings: Array.from({ length: 50 }, () => ({
        date: new Date('2026-09-07T00:00:00.000Z'),
      })),
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-51' });

    await expect(
      service.addBooking('schedule-bimbingan-senin', {
        date: '2026-09-07',
        thesisStudentId: 'student-51',
      }),
    ).resolves.toBeDefined();
  });

  it('rejects a booking on a date that has been cancelled', async () => {
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: 5,
      exceptions: [
        { date: new Date('2026-09-07T00:00:00.000Z'), cancelled: true },
      ],
      bookings: [],
    });

    await expect(
      service.addBooking('schedule-bimbingan-senin', {
        date: '2026-09-07',
        thesisStudentId: 'student-1',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('self-books using the email to look up the matching thesis student', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: 2,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook(
      'schedule-bimbingan-senin',
      '2026-09-07',
      ' Siswa@Example.com ',
    );

    expect(prisma.thesisStudent.findUnique).toHaveBeenCalledWith({
      where: { email: 'siswa@example.com' },
    });
    expect(prisma.scheduleBooking.create).toHaveBeenCalledWith({
      data: {
        scheduleActivityId: 'schedule-bimbingan-senin',
        date: new Date('2026-09-07T00:00:00.000Z'),
        thesisStudentId: 'student-9',
      },
      include: { thesisStudent: true },
    });
  });

  it('rejects self-booking for an email with no matching thesis student', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue(null);

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        '2026-09-07',
        'unknown@example.com',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking for a date in the past', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        yesterday,
        'siswa@example.com',
      ),
    ).rejects.toThrow('sudah lewat');
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
  });

  it('rejects self-booking more than 7 days ahead', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const tooFar = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    await expect(
      service.selfBook('schedule-bimbingan-senin', tooFar, 'siswa@example.com'),
    ).rejects.toThrow('7 hari ke depan');
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
  });

  it('accepts self-booking exactly 7 days ahead', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const boundary = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: 5,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook(
      'schedule-bimbingan-senin',
      boundary,
      'siswa@example.com',
    );

    expect(prisma.scheduleBooking.create).toHaveBeenCalled();
  });

  it('rejects self-booking once the effective quota is full', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: 1,
      exceptions: [],
      bookings: [{ date: new Date('2026-09-07T00:00:00.000Z') }],
    });

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        '2026-09-07',
        'siswa@example.com',
      ),
    ).rejects.toThrow('Kuota sudah penuh');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking a date already auto-cancelled for a no-show', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      category: 'Bimbingan',
      quota: 5,
      exceptions: [],
    });
    prisma.scheduleBooking.findFirst.mockResolvedValue({
      id: 'old-booking',
      noShowAt: new Date(),
    });

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        '2026-09-07',
        'siswa@example.com',
      ),
    ).rejects.toThrow('sudah otomatis dibatalkan');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking a Bimbingan slot whose quota has not been set yet', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: null,
      exceptions: [],
      bookings: [],
    });

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        '2026-09-07',
        'siswa@example.com',
      ),
    ).rejects.toThrow('belum diatur dosen pembimbing');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking a Seminar TA slot — it is a fixed committee assignment, not open registration', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-seminar',
      category: 'Seminar TA',
      quota: null,
      exceptions: [],
      bookings: [],
    });

    await expect(
      service.selfBook('schedule-seminar', '2026-09-07', 'siswa@example.com'),
    ).rejects.toThrow('hanya tersedia untuk jadwal Bimbingan');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking any non-Bimbingan category, regardless of quota or booking history', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-rapat',
      category: 'Rapat',
      quota: null,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.findFirst.mockResolvedValue({
      id: 'old-booking',
      noShowAt: new Date(),
    });
    prisma.scheduleBooking.count.mockResolvedValue(5);

    await expect(
      service.selfBook('schedule-rapat', '2026-09-07', 'siswa@example.com'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking a 3rd slot within the same week', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      category: 'Bimbingan',
      quota: 5,
      exceptions: [],
    });
    prisma.scheduleBooking.count.mockResolvedValue(2);

    await expect(
      service.selfBook(
        'schedule-bimbingan-senin',
        '2026-09-07',
        'siswa@example.com',
      ),
    ).rejects.toThrow('Maksimal 2 kali pemilihan jadwal');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('allows a 2nd self-booking within the same week', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleBooking.count.mockResolvedValue(1);
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: 5,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook(
      'schedule-bimbingan-senin',
      '2026-09-07',
      'siswa@example.com',
    );

    expect(prisma.scheduleBooking.create).toHaveBeenCalled();
  });

  it('does not count a no-show booking toward the effective quota', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      category: 'Bimbingan',
      quota: 1,
      exceptions: [],
      bookings: [
        {
          date: new Date('2026-09-07T00:00:00.000Z'),
          noShowAt: new Date('2026-09-07T05:00:00.000Z'),
        },
      ],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook(
      'schedule-bimbingan-senin',
      '2026-09-07',
      'siswa@example.com',
    );

    expect(prisma.scheduleBooking.create).toHaveBeenCalled();
  });

  it('rejects cancelling a booking that has already been auto-cancelled as a no-show', async () => {
    prisma.scheduleBooking.findUnique.mockResolvedValue({
      id: 'booking-9',
      thesisStudentId: 'student-9',
      date: new Date('2026-09-07T00:00:00.000Z'),
      noShowAt: new Date(),
    });
    prisma.thesisStudent.findUnique.mockResolvedValue({
      id: 'student-9',
      email: 'siswa@example.com',
    });

    await expect(
      service.selfCancelBooking('booking-9', 'siswa@example.com'),
    ).rejects.toThrow('sudah otomatis dibatalkan');
    expect(prisma.scheduleBooking.delete).not.toHaveBeenCalled();
  });

  describe('Capstone teammate invites', () => {
    const capstoneActivity = {
      id: 'schedule-bimbingan-senin',
      title: 'Bimbingan Senin',
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang 101',
      category: 'Bimbingan',
      quota: 5,
      exceptions: [],
      bookings: [],
    };

    it('creates an invite for each valid teammate NIM and ignores invalid ones, without failing the booking', async () => {
      prisma.thesisStudent.findUnique.mockImplementation(
        ({ where }: { where: { email?: string; nim?: string } }) => {
          if (where.email)
            return { id: 'host-1', nim: '111', scheme: 'Capstone' };
          if (where.nim === '222')
            return {
              id: 'mate-1',
              nim: '222',
              scheme: 'Capstone',
              email: 'mate@example.com',
              locale: 'id',
            };
          if (where.nim === '333') return null; // not found
          if (where.nim === '444')
            return {
              id: 'reg-1',
              nim: '444',
              scheme: 'Reguler',
              email: 'reg@example.com',
            };
          return null;
        },
      );
      prisma.scheduleActivity.findUnique.mockResolvedValue(capstoneActivity);
      prisma.scheduleBooking.create.mockResolvedValue({
        id: 'booking-host',
        scheduleActivityId: capstoneActivity.id,
        date: new Date('2026-09-07T00:00:00.000Z'),
      });
      prisma.scheduleBooking.findUnique.mockResolvedValue(null); // no one already booked
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(null); // no prior invite
      prisma.scheduleBookingInvite.create.mockResolvedValue({ id: 'invite-1' });

      // Exactly MAX_INVITES_PER_BOOKING (4) NIMs — the cap itself has its
      // own test below.
      const result = await service.selfBook(
        capstoneActivity.id,
        '2026-09-07',
        'host@example.com',
        ['222', '111', '333', '444'],
      );

      expect(result).toMatchObject({
        id: 'booking-host',
        invites: {
          sent: ['222'],
          skipped: [
            { nim: '111', reason: 'Tidak bisa mengundang diri sendiri.' },
            { nim: '333', reason: 'NIM tidak ditemukan.' },
            { nim: '444', reason: 'Bukan mahasiswa skema Capstone.' },
          ],
        },
      });
      expect(prisma.scheduleBookingInvite.create).toHaveBeenCalledTimes(1);
      expect(prisma.scheduleBookingInvite.create).toHaveBeenCalledWith({
        data: {
          hostBookingId: 'booking-host',
          invitedStudentId: 'mate-1',
          tokenHash: expect.any(String),
        },
      });
      expect(mailer.notifyStudentGroupInvite).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'mate@example.com', inviterName: '111' }),
      );
    });

    it('skips a teammate who has no email on file, without contacting the mailer', async () => {
      prisma.thesisStudent.findUnique.mockImplementation(
        ({ where }: { where: { email?: string; nim?: string } }) =>
          where.email
            ? { id: 'host-1', nim: '111', scheme: 'Capstone' }
            : { id: 'nomail-1', nim: '555', scheme: 'Capstone', email: null },
      );
      prisma.scheduleActivity.findUnique.mockResolvedValue(capstoneActivity);
      prisma.scheduleBooking.create.mockResolvedValue({
        id: 'booking-host',
        scheduleActivityId: capstoneActivity.id,
        date: new Date('2026-09-07T00:00:00.000Z'),
      });

      const result = await service.selfBook(
        capstoneActivity.id,
        '2026-09-07',
        'host@example.com',
        ['555'],
      );

      expect(result).toMatchObject({
        invites: {
          sent: [],
          skipped: [
            {
              nim: '555',
              reason: 'Belum ada email terdaftar untuk mahasiswa ini.',
            },
          ],
        },
      });
      expect(prisma.scheduleBookingInvite.create).not.toHaveBeenCalled();
      expect(mailer.notifyStudentGroupInvite).not.toHaveBeenCalled();
    });

    it('caps invites at MAX_INVITES_PER_BOOKING and silently drops NIMs beyond that', async () => {
      prisma.thesisStudent.findUnique.mockImplementation(
        ({ where }: { where: { email?: string; nim?: string } }) =>
          where.email
            ? { id: 'host-1', nim: '111', scheme: 'Capstone' }
            : {
                id: `mate-${where.nim}`,
                nim: where.nim,
                scheme: 'Capstone',
                email: `${where.nim}@example.com`,
              },
      );
      prisma.scheduleActivity.findUnique.mockResolvedValue(capstoneActivity);
      prisma.scheduleBooking.create.mockResolvedValue({
        id: 'booking-host',
        scheduleActivityId: capstoneActivity.id,
        date: new Date('2026-09-07T00:00:00.000Z'),
      });
      prisma.scheduleBooking.findUnique.mockResolvedValue(null);
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(null);
      prisma.scheduleBookingInvite.create.mockResolvedValue({ id: 'invite-x' });

      const result = await service.selfBook(
        capstoneActivity.id,
        '2026-09-07',
        'host@example.com',
        ['201', '202', '203', '204', '205'],
      );

      expect(result).toMatchObject({
        invites: { sent: ['201', '202', '203', '204'] },
      });
      expect(prisma.scheduleBookingInvite.create).toHaveBeenCalledTimes(4);
    });

    it('does not invite anyone for a Reguler student, even if inviteNims is sent', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        id: 'host-1',
        nim: '111',
        scheme: 'Reguler',
      });
      prisma.scheduleActivity.findUnique.mockResolvedValue(capstoneActivity);
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-host' });

      const result = await service.selfBook(
        capstoneActivity.id,
        '2026-09-07',
        'host@example.com',
        ['222'],
      );

      expect(result).toEqual({ id: 'booking-host' });
      expect(prisma.scheduleBookingInvite.create).not.toHaveBeenCalled();
      expect(mailer.notifyStudentGroupInvite).not.toHaveBeenCalled();
    });

    it('skips a teammate already booked or already invited for the same sitting', async () => {
      prisma.thesisStudent.findUnique.mockImplementation(
        ({ where }: { where: { email?: string; nim?: string } }) =>
          where.email
            ? { id: 'host-1', nim: '111', scheme: 'Capstone' }
            : {
                id: 'mate-1',
                nim: '222',
                scheme: 'Capstone',
                email: 'mate@example.com',
              },
      );
      prisma.scheduleActivity.findUnique.mockResolvedValue(capstoneActivity);
      prisma.scheduleBooking.create.mockResolvedValue({
        id: 'booking-host',
        scheduleActivityId: capstoneActivity.id,
        date: new Date('2026-09-07T00:00:00.000Z'),
      });
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'already-booked',
      });

      const result = await service.selfBook(
        capstoneActivity.id,
        '2026-09-07',
        'host@example.com',
        ['222'],
      );

      expect(result).toMatchObject({
        invites: {
          sent: [],
          skipped: [{ nim: '222', reason: 'Sudah terdaftar pada sesi ini.' }],
        },
      });
      expect(prisma.scheduleBookingInvite.create).not.toHaveBeenCalled();
    });

    it('reads an invite by its raw token without mutating anything', async () => {
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
        status: 'Pending',
        hostBooking: {
          date: new Date('2026-09-07T00:00:00.000Z'),
          thesisStudent: { name: 'Host Name', nim: '111' },
          scheduleActivity: {
            startTime: '09:00',
            endTime: '10:00',
            location: 'Ruang 101',
          },
        },
        invitedStudent: { name: null, nim: '222' },
      });

      const invite = await service.getBookingInvite('raw-token');

      expect(invite).toEqual({
        status: 'Pending',
        inviterName: 'Host Name',
        invitedName: '222',
        date: '2026-09-07',
        startTime: '09:00',
        endTime: '10:00',
        location: 'Ruang 101',
      });
      expect(prisma.scheduleBookingInvite.update).not.toHaveBeenCalled();
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('rejects reading an invite whose token does not match any row', async () => {
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(null);

      await expect(service.getBookingInvite('bad-token')).rejects.toThrow(
        'tidak ditemukan atau sudah kedaluwarsa',
      );
    });

    it('accepting an invite creates the teammate a booking that counts toward quota', async () => {
      const invite = {
        id: 'invite-1',
        status: 'Pending',
        invitedStudentId: 'mate-1',
        invitedStudent: {
          id: 'mate-1',
          nim: '222',
          name: 'Mate',
          status: 'Berjalan',
        },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: new Date('2026-09-07T00:00:00.000Z'),
          thesisStudent: {
            email: null,
            name: 'Host',
            nim: '111',
            locale: 'id',
          },
        },
      };
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(invite);
      prisma.scheduleBooking.findUnique.mockResolvedValue(null); // not already booked
      // Room for one more (host already holds 1 of 2) — the teammate's
      // accept takes the second seat, same as a direct self-booking would.
      prisma.scheduleActivity.findUnique.mockResolvedValue({
        ...capstoneActivity,
        quota: 2,
        bookings: [
          {
            date: invite.hostBooking.date,
            noShowAt: null,
            originInviteId: null,
          },
        ],
      });
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-mate' });

      const result = await service.respondToBookingInvite(
        'raw-token',
        'accept',
      );

      expect(result).toEqual({ status: 'Accepted' });
      expect(prisma.scheduleBooking.create).toHaveBeenCalledWith({
        data: {
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: invite.hostBooking.date,
          thesisStudentId: 'mate-1',
          originInviteId: 'invite-1',
        },
        include: { thesisStudent: true },
      });
      expect(prisma.scheduleBookingInvite.update).toHaveBeenCalledWith({
        where: { id: 'invite-1' },
        data: { status: 'Accepted', respondedAt: expect.any(Date) },
      });
      // Host has no email on file in this fixture — notifyInviter must not
      // attempt a send at all rather than erroring on a null recipient.
      expect(mailer.notifyStudentGroupInviteResponse).not.toHaveBeenCalled();
    });

    it('rejects accepting an invite once the slot has filled up, and leaves the invite Pending', async () => {
      const invite = {
        id: 'invite-1',
        status: 'Pending',
        invitedStudentId: 'mate-1',
        invitedStudent: { id: 'mate-1', nim: '222', status: 'Berjalan' },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: new Date('2026-09-07T00:00:00.000Z'),
          thesisStudent: { email: null },
        },
      };
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(invite);
      prisma.scheduleBooking.findUnique.mockResolvedValue(null);
      prisma.scheduleActivity.findUnique.mockResolvedValue({
        ...capstoneActivity,
        quota: 1,
        bookings: [
          {
            date: invite.hostBooking.date,
            noShowAt: null,
            originInviteId: null,
          },
        ],
      });

      await expect(
        service.respondToBookingInvite('raw-token', 'accept'),
      ).rejects.toThrow('Kuota sudah penuh');

      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
      expect(prisma.scheduleBookingInvite.update).not.toHaveBeenCalled();
    });

    it('accepting when already booked that date some other way is a no-op booking-wise, and still marks the invite Accepted', async () => {
      const invite = {
        id: 'invite-1',
        status: 'Pending',
        invitedStudentId: 'mate-1',
        invitedStudent: { id: 'mate-1', nim: '222', status: 'Berjalan' },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: new Date('2026-09-07T00:00:00.000Z'),
          thesisStudent: { email: null },
        },
      };
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(invite);
      // Mate already self-booked this exact date/activity independently.
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'already-there',
      });

      const result = await service.respondToBookingInvite(
        'raw-token',
        'accept',
      );

      expect(result).toEqual({ status: 'Accepted' });
      expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
      expect(prisma.scheduleBookingInvite.update).toHaveBeenCalledWith({
        where: { id: 'invite-1' },
        data: { status: 'Accepted', respondedAt: expect.any(Date) },
      });
    });

    it('notifies the inviter (when they have an email) once a teammate responds', async () => {
      const invite = {
        id: 'invite-1',
        status: 'Pending',
        invitedStudentId: 'mate-1',
        invitedStudent: {
          id: 'mate-1',
          nim: '222',
          name: 'Mate',
          status: 'Berjalan',
        },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: new Date('2026-09-07T00:00:00.000Z'),
          thesisStudent: {
            email: 'host@example.com',
            name: 'Host',
            nim: '111',
            locale: 'id',
          },
        },
      };
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue(invite);

      await service.respondToBookingInvite('raw-token', 'decline');

      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
      expect(prisma.scheduleBookingInvite.update).toHaveBeenCalledWith({
        where: { id: 'invite-1' },
        data: { status: 'Declined', respondedAt: expect.any(Date) },
      });
      expect(mailer.notifyStudentGroupInviteResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'host@example.com',
          teammateName: 'Mate',
          accepted: false,
        }),
      );
    });

    it('rejects responding to an invite that was already responded to', async () => {
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
        id: 'invite-1',
        status: 'Accepted',
      });

      await expect(
        service.respondToBookingInvite('raw-token', 'decline'),
      ).rejects.toThrow('sudah direspons sebelumnya');
      expect(prisma.scheduleBookingInvite.update).not.toHaveBeenCalled();
    });

    it('rejects accepting an invite for a session date that has already passed', async () => {
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
        id: 'invite-1',
        status: 'Pending',
        invitedStudent: { id: 'mate-1', nim: '222', status: 'Berjalan' },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'schedule-bimbingan-senin',
          date: new Date('2020-01-01T00:00:00.000Z'),
          thesisStudent: { email: null },
        },
      });

      await expect(
        service.respondToBookingInvite('raw-token', 'accept'),
      ).rejects.toThrow('sudah lewat');
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('counts an invite-originated booking toward the slot quota just like any other', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
      prisma.scheduleActivity.findUnique.mockResolvedValue({
        id: 'schedule-bimbingan-senin',
        category: 'Bimbingan',
        quota: 1,
        exceptions: [],
        // A teammate who joined via an accepted invite already fills the
        // slot's only seat — a new self-booking on top of it must be
        // rejected the same as if anyone else had booked it directly.
        bookings: [
          {
            date: new Date('2026-09-07T00:00:00.000Z'),
            noShowAt: null,
            originInviteId: 'some-other-invite',
          },
        ],
      });

      await expect(
        service.selfBook(
          'schedule-bimbingan-senin',
          '2026-09-07',
          'siswa@example.com',
        ),
      ).rejects.toThrow('Kuota sudah penuh');
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });
  });

  describe('cancelOverdueNoShowBookings', () => {
    it('marks a booking as no-show once past the 1-hour deadline with no riwayat', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          id: 'booking-1',
          thesisStudentId: 'student-1',
          date: new Date('2020-01-06T00:00:00.000Z'),
          scheduleActivity: { startTime: '09:00', exceptions: [] },
          thesisStudent: { name: 'Student One', nim: '123', email: null },
        },
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      const count = await service.cancelOverdueNoShowBookings();

      expect(count).toBe(1);
      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['booking-1'] } },
        data: { noShowAt: expect.any(Date) },
      });
    });

    it('does not mark a booking whose session is still more than 1 hour away', async () => {
      const farFuture = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const dateKey = farFuture.toISOString().slice(0, 10);
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          id: 'booking-2',
          thesisStudentId: 'student-2',
          date: new Date(`${dateKey}T00:00:00.000Z`),
          scheduleActivity: { startTime: '23:59', exceptions: [] },
        },
      ]);

      const count = await service.cancelOverdueNoShowBookings();

      expect(count).toBe(0);
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
    });

    it('does not mark a booking that already has riwayat recorded', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          id: 'booking-3',
          thesisStudentId: 'student-3',
          date: new Date('2020-01-06T00:00:00.000Z'),
          scheduleActivity: { startTime: '09:00', exceptions: [] },
        },
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue({ id: 'progress-3' });

      const count = await service.cancelOverdueNoShowBookings();

      expect(count).toBe(0);
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
    });

    it('does not mark a booking whose occurrence was cancelled by an admin exception', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          id: 'booking-4',
          thesisStudentId: 'student-4',
          date: new Date('2020-01-06T00:00:00.000Z'),
          scheduleActivity: {
            startTime: '09:00',
            exceptions: [
              { date: new Date('2020-01-06T00:00:00.000Z'), cancelled: true },
            ],
          },
        },
      ]);

      const count = await service.cancelOverdueNoShowBookings();

      expect(count).toBe(0);
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
      expect(prisma.thesisProgress.findUnique).not.toHaveBeenCalled();
    });
  });

  it('rejects a schedule whose end time is not after its start time', async () => {
    // create() is async, so the validation error arrives as a rejection.
    await expect(
      service.create({
        title: 'Invalid activity',
        category: 'Lainnya',
        dayOfWeek: 1,
        startTime: '12:00',
        endTime: '10:00',
        startDate: '2026-08-31',
        recurrenceWeeks: 16,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleActivity.create).not.toHaveBeenCalled();
  });

  describe('selfCancelBooking', () => {
    it('rejects cancelling a booking that already has progress recorded', async () => {
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'booking-1',
        thesisStudentId: 'student-1',
        date: new Date('2026-09-07T00:00:00.000Z'),
      });
      prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-1' });
      prisma.thesisProgress.findUnique.mockResolvedValue({ id: 'progress-1' });

      await expect(
        service.selfCancelBooking('booking-1', 'siswa@example.com'),
      ).rejects.toThrow('progressnya sudah dicatat');
      expect(prisma.scheduleBooking.delete).not.toHaveBeenCalled();
    });

    it('allows cancelling a booking with no progress recorded', async () => {
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'booking-1',
        thesisStudentId: 'student-1',
        date: new Date('2026-09-07T00:00:00.000Z'),
      });
      prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-1' });
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      await service.selfCancelBooking('booking-1', 'siswa@example.com');

      expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({
        where: { id: 'booking-1' },
      });
    });
  });

  describe('checkAndSendMissingQuotaReminder', () => {
    function targetDateKey(): string {
      const now = new Date();
      const today = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      return new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
    }

    function isoDow(dateKeyStr: string): number {
      const jsDay = new Date(`${dateKeyStr}T00:00:00.000Z`).getUTCDay();
      return jsDay === 0 ? 7 : jsDay;
    }

    it('emails the admin when a Bimbingan slot 2 days out still has no quota', async () => {
      const dateKeyStr = targetDateKey();
      prisma.scheduleActivity.findMany.mockResolvedValue([
        {
          id: 'schedule-bimbingan-x',
          title: 'Bimbingan Mahasiswa',
          category: 'Bimbingan',
          dayOfWeek: isoDow(dateKeyStr),
          startTime: '09:00',
          endTime: '10:00',
          className: null,
          location: null,
          startDate: new Date(`${dateKeyStr}T00:00:00.000Z`),
          recurrenceWeeks: 1,
          order: 0,
          published: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          quota: null,
          exceptions: [],
          bookings: [],
        },
      ]);

      const sent = await service.checkAndSendMissingQuotaReminder();

      expect(sent).toBe(true);
      expect(mailer.notifyAdminMissingQuota).toHaveBeenCalledWith({
        date: dateKeyStr,
        activities: [
          {
            title: 'Bimbingan Mahasiswa',
            startTime: '09:00',
            endTime: '10:00',
          },
        ],
      });
    });

    it('does not email when the quota is already set', async () => {
      const dateKeyStr = targetDateKey();
      prisma.scheduleActivity.findMany.mockResolvedValue([
        {
          id: 'schedule-bimbingan-x',
          title: 'Bimbingan Mahasiswa',
          category: 'Bimbingan',
          dayOfWeek: isoDow(dateKeyStr),
          startTime: '09:00',
          endTime: '10:00',
          className: null,
          location: null,
          startDate: new Date(`${dateKeyStr}T00:00:00.000Z`),
          recurrenceWeeks: 1,
          order: 0,
          published: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          quota: 3,
          exceptions: [],
          bookings: [],
        },
      ]);

      const sent = await service.checkAndSendMissingQuotaReminder();

      expect(sent).toBe(false);
      expect(mailer.notifyAdminMissingQuota).not.toHaveBeenCalled();
    });

    it('ignores a non-Bimbingan category with no quota', async () => {
      const dateKeyStr = targetDateKey();
      prisma.scheduleActivity.findMany.mockResolvedValue([
        {
          id: 'schedule-seminar-x',
          title: 'Seminar Proposal',
          category: 'Seminar TA',
          dayOfWeek: isoDow(dateKeyStr),
          startTime: '09:00',
          endTime: '10:00',
          className: null,
          location: null,
          startDate: new Date(`${dateKeyStr}T00:00:00.000Z`),
          recurrenceWeeks: 1,
          order: 0,
          published: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          quota: null,
          exceptions: [],
          bookings: [],
        },
      ]);

      const sent = await service.checkAndSendMissingQuotaReminder();

      expect(sent).toBe(false);
      expect(mailer.notifyAdminMissingQuota).not.toHaveBeenCalled();
    });
  });
});
