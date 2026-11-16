import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { SwitchSeatModeDto } from './dto/switch-seat-mode.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';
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
      update: jest.fn(),
    },
    scheduleException: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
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
      update: jest.fn(),
    },
    thesisStudent: {
      findUnique: jest.fn(),
    },
    thesisProgress: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    ),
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
    notifyStudentExtraBooking: jest.fn().mockResolvedValue(undefined),
    notifyStudentGroupInviteResponse: jest.fn().mockResolvedValue(undefined),
    notifyStudentSeatModeChanged: jest.fn().mockResolvedValue(undefined),
    notifyAdminSeatModeChanged: jest.fn().mockResolvedValue(undefined),
  };
  const thesisStudentsService = {
    getNextChapterToPrepare: jest.fn().mockResolvedValue(null),
    applyBimbinganBlock: jest.fn().mockResolvedValue(null),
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
    prisma.scheduleException.findUnique.mockResolvedValue(null);
    thesisStudentsService.applyBimbinganBlock.mockResolvedValue(null);
    // The post-write seat recount in addBooking() reads the date's active
    // seats; tests that exercise a race return rows explicitly.
    prisma.scheduleBooking.findMany.mockResolvedValue([]);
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
        seatMode: null,
        fillDeadlineHours: 24,
        fillReminderHours: null,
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
        seatMode: null,
        fillDeadlineHours: 24,
        fillReminderHours: null,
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
            bimbinganMode: 'sync_luring',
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
        bimbinganMode: 'sync_luring',
        seatMode: null,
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
          scheduleActivity: { bimbinganMode: null },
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
          seatMode: null,
          fillDeadlineHours: 24,
          fillReminderHours: null,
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
          scheduleActivity: { bimbinganMode: null },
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
          scheduleActivity: { startTime: '09:00' },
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
    // A booking made under the current rule: riwayat due 24 hours before the session.
    const bookingBase = {
      fillDeadlineHours: 24,
      createdAt: new Date('2019-12-01T00:00:00.000Z'),
      addedByDosenAt: null,
      extraFillUntil: null,
    };

    it('marks a booking as no-show once past the 24-hour deadline with no riwayat', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          ...bookingBase,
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
      // A miss the student chose themselves is recorded as one, and may block them.
      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['booking-1'] } },
        data: { noShowAt: expect.any(Date), autoCancelledAt: expect.any(Date) },
      });
      expect(thesisStudentsService.applyBimbinganBlock).toHaveBeenCalledWith(
        'student-1',
        expect.any(Date),
      );
    });

    it('does not count a seat the dosen added by hand as a miss', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          ...bookingBase,
          id: 'booking-added',
          thesisStudentId: 'student-1',
          date: new Date('2020-01-06T00:00:00.000Z'),
          addedByDosenAt: new Date('2020-01-01T00:00:00.000Z'),
          extraFillUntil: null,
          lateFillGrantedAt: null,
          lateFillUntil: null,
          scheduleActivity: {
            startTime: '09:00',
            endTime: '10:00',
            exceptions: [],
          },
          thesisStudent: { name: 'Student One', nim: '123', email: null },
        },
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      await service.cancelOverdueNoShowBookings();

      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['booking-added'] } },
        data: { noShowAt: expect.any(Date) },
      });
      expect(thesisStudentsService.applyBimbinganBlock).not.toHaveBeenCalled();
    });

    it('keeps the old 1-hour deadline for a booking made before the 24-hour rule', async () => {
      const soon = new Date(Date.now() + 5 * 60 * 60 * 1000);
      const dateKey = soon.toISOString().slice(0, 10);
      // Starts in about 5 hours: past a 24-hour deadline, but not the old 1-hour one.
      const startTime = new Date(soon.getTime() + 7 * 60 * 60 * 1000)
        .toISOString()
        .slice(11, 16);
      const row = (hours: number) => ({
        ...bookingBase,
        fillDeadlineHours: hours,
        id: `booking-${hours}`,
        thesisStudentId: 'student-1',
        date: new Date(`${dateKey}T00:00:00.000Z`),
        scheduleActivity: { startTime, endTime: '23:59', exceptions: [] },
        thesisStudent: { name: 'Student One', nim: '123', email: null },
      });
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      prisma.scheduleBooking.findMany.mockResolvedValue([row(1)]);
      expect(await service.cancelOverdueNoShowBookings()).toBe(0);

      prisma.scheduleBooking.findMany.mockResolvedValue([row(24)]);
      expect(await service.cancelOverdueNoShowBookings()).toBe(1);
    });

    it('does not mark a booking whose session is still more than 24 hours away', async () => {
      const farFuture = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const dateKey = farFuture.toISOString().slice(0, 10);
      prisma.scheduleBooking.findMany.mockResolvedValue([
        {
          ...bookingBase,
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
          ...bookingBase,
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

  describe('addExtraBooking', () => {
    // Monday 7 Sep 2026 is the 2nd weekly occurrence of this activity.
    const activity = (overrides: Record<string, unknown> = {}) => ({
      id: 'act-1',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startDate: new Date('2026-08-31T00:00:00.000Z'),
      recurrenceWeeks: 16,
      startTime: '11:00',
      endTime: '13:00',
      location: 'Ruang 1',
      quota: 4,
      exceptions: [],
      bookings: [],
      ...overrides,
    });
    const student = {
      id: 'student-9',
      nim: '121140999',
      name: 'Budi',
      email: 'budi@student.itera.ac.id',
      locale: 'id',
      status: 'Berjalan',
    };

    beforeEach(() => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student);
      prisma.scheduleBooking.findUnique.mockResolvedValue(null);
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'new-booking' });
    });

    it('adds the student outside the quota, flags it, and emails them a deadline 24h after the session', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        activity({
          // Four active bookings already fill the quota of 4.
          bookings: Array.from({ length: 4 }, (_, i) => ({
            id: `b${i}`,
            date: new Date('2026-09-07T00:00:00.000Z'),
            noShowAt: null,
            addedByDosenAt: null,
          })),
        }),
      );

      const result = await service.addExtraBooking(
        'act-1',
        '2026-09-07',
        ' 121140999 ',
      );

      const [[{ data }]] = prisma.scheduleBooking.create.mock.calls as [
        [{ data: { extraFillUntil: Date | null; addedByDosenAt: Date } }],
      ];
      expect(data).toMatchObject({
        scheduleActivityId: 'act-1',
        thesisStudentId: 'student-9',
        addedByDosenAt: expect.any(Date),
        unfilledReminderSentAt: expect.any(Date),
        // The session (7 Sep 11:00-13:00 WIB) is still to come: no deadline
        // is stored from the add; it is derived from the session end.
        extraFillUntil: null,
        lateFillUntil: null,
      });
      // 24h after the session ends (13:00 WIB = 06:00Z), not after the add.
      const fillUntil = '2026-09-08T06:00:00.000Z';
      expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'budi@student.itera.ac.id',
          date: '2026-09-07',
          startTime: '11:00',
          until: new Date(fillUntil),
          past: false,
        }),
      );
      expect(result).toMatchObject({
        studentName: 'Budi',
        emailed: true,
        fillUntil,
        sessionEnded: false,
      });
    });

    it('skips the email when the student has no address on file', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
      prisma.thesisStudent.findUnique.mockResolvedValue({
        ...student,
        email: null,
      });
      const result = await service.addExtraBooking(
        'act-1',
        '2026-09-07',
        '121140999',
      );
      expect(mailer.notifyStudentExtraBooking).not.toHaveBeenCalled();
      expect(result.emailed).toBe(false);
    });

    it('refuses a student already registered for that date', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'b1',
        noShowAt: null,
      });
      await expect(
        service.addExtraBooking('act-1', '2026-09-07', '121140999'),
      ).rejects.toThrow('sudah terdaftar');
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('brings a cancelled booking back instead of failing on its unique key', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'old',
        noShowAt: new Date(),
      });
      prisma.scheduleBooking.update.mockResolvedValue({ id: 'old' });
      prisma.thesisProgress.updateMany.mockResolvedValue({ count: 0 });

      await service.addExtraBooking('act-1', '2026-09-07', '121140999');

      expect(prisma.scheduleBooking.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'old' },
          data: expect.objectContaining({
            noShowAt: null,
            cancelledAt: null,
            addedByDosenAt: expect.any(Date),
          }),
        }),
      );
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it.each([
      [
        'a non-Bimbingan activity',
        { category: 'Seminar TA' },
        '2026-09-07',
        'Hanya|hanya',
      ],
      ['a date that is not an occurrence', {}, '2026-09-08', 'bukan jadwal'],
      // Before the series started: not an occurrence either.
      ['a date before the series', {}, '2026-08-24', 'bukan jadwal'],
      ['an impossible calendar date', {}, '2026-02-31', 'tidak valid'],
      [
        'a cancelled occurrence',
        {
          exceptions: [
            { date: new Date('2026-09-07T00:00:00.000Z'), cancelled: true },
          ],
        },
        '2026-09-07',
        'dibatalkan',
      ],
    ])('refuses %s', async (_name, overrides, date, message) => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity(overrides));
      await expect(
        service.addExtraBooking('act-1', date, '121140999'),
      ).rejects.toThrow(new RegExp(message));
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    describe('a session that has already ended', () => {
      // "Now" is pinned to 2026-09-01 10:00 WIB; the 31 Aug occurrence ran
      // 11:00-13:00 WIB the day before.
      it('adds the student and records a 24h fill window on the booking', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
        const result = await service.addExtraBooking(
          'act-1',
          '2026-08-31',
          '121140999',
        );
        const [[{ data }]] = prisma.scheduleBooking.create.mock.calls as [
          [
            {
              data: {
                addedByDosenAt: Date;
                extraFillUntil: Date;
                lateFillGrantedAt: Date | null;
                lateFillUntil: Date | null;
                noShowAt?: Date | null;
              };
            },
          ],
        ];
        // Not voided on the spot: the sweep waits for extraFillUntil.
        expect(data.noShowAt).toBeUndefined();
        expect(data.lateFillGrantedAt).toEqual(data.addedByDosenAt);
        expect(data.lateFillUntil).toEqual(data.extraFillUntil);
        expect(
          data.lateFillUntil!.getTime() - data.addedByDosenAt.getTime(),
        ).toBe(24 * 60 * 60 * 1000);
        expect(result.sessionEnded).toBe(true);
        expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
          expect.objectContaining({ date: '2026-08-31', past: true }),
        );
      });

      it('counts a session as ended only once its end time has passed', async () => {
        // 1 Sep 2026 is a Tuesday: a session 09:00-11:00 WIB is running at
        // the pinned 10:00 WIB, so it is an ordinary extra seat.
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          activity({ dayOfWeek: 2, startTime: '09:00', endTime: '11:00' }),
        );
        const result = await service.addExtraBooking(
          'act-1',
          '2026-09-01',
          '121140999',
        );
        const [[{ data }]] = prisma.scheduleBooking.create.mock.calls as [
          [{ data: { lateFillGrantedAt: Date | null } }],
        ];
        expect(data.lateFillGrantedAt).toBeNull();
        expect(result.sessionEnded).toBe(false);
      });

      it('applies a per-date end-time override when deciding', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          activity({
            dayOfWeek: 2,
            startTime: '09:00',
            endTime: '11:00',
            exceptions: [
              {
                date: new Date('2026-09-01T00:00:00.000Z'),
                cancelled: false,
                endTime: '09:30',
              },
            ],
          }),
        );
        const result = await service.addExtraBooking(
          'act-1',
          '2026-09-01',
          '121140999',
        );
        expect(result.sessionEnded).toBe(true);
      });

      it('still refuses a cancelled date and keeps the hybrid seat mode', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          activity({
            exceptions: [
              { date: new Date('2026-08-31T00:00:00.000Z'), cancelled: true },
            ],
          }),
        );
        await expect(
          service.addExtraBooking('act-1', '2026-08-31', '121140999'),
        ).rejects.toThrow('dibatalkan');

        prisma.scheduleActivity.findUnique.mockResolvedValue(
          activity({ bimbinganMode: 'hybrid', quota: 2, asyncQuota: 2 }),
        );
        await service.addExtraBooking(
          'act-1',
          '2026-08-31',
          '121140999',
          'async',
        );
        const [[{ data }]] = prisma.scheduleBooking.create.mock.calls as [
          [{ data: { seatMode: string | null } }],
        ];
        expect(data.seatMode).toBe('async');
      });

      it('clears a stale grant when a cancelled booking is brought back for a future date', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
        prisma.scheduleBooking.findUnique.mockResolvedValue({
          id: 'old',
          noShowAt: new Date(),
          lateFillGrantedAt: new Date('2026-08-01T00:00:00.000Z'),
        });
        prisma.scheduleBooking.update.mockResolvedValue({ id: 'old' });
        prisma.thesisProgress.updateMany.mockResolvedValue({ count: 0 });
        await service.addExtraBooking('act-1', '2026-09-07', '121140999');
        expect(prisma.scheduleBooking.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              lateFillGrantedAt: null,
              lateFillUntil: null,
            }),
          }),
        );
      });
    });

    it('answers a racing duplicate add with a 400, not a raw 500 (regression)', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
      prisma.scheduleBooking.create.mockRejectedValueOnce(
        Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
      );
      await expect(
        service.addExtraBooking('act-1', '2026-09-07', '121140999'),
      ).rejects.toThrow(
        new BadRequestException(
          'Mahasiswa ini sudah terdaftar pada tanggal ini',
        ),
      );
    });

    it('refuses an unknown NIM and a finished student', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(activity());
      prisma.thesisStudent.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.addExtraBooking('act-1', '2026-09-07', '000'),
      ).rejects.toBeInstanceOf(NotFoundException);

      prisma.thesisStudent.findUnique.mockResolvedValueOnce({
        ...student,
        status: 'Selesai',
      });
      await expect(
        service.addExtraBooking('act-1', '2026-09-07', '121140999'),
      ).rejects.toThrow('sudah selesai');
    });

    it('looks a NIM up to a name, and rejects a blank or unknown one', async () => {
      await expect(
        service.lookupStudentByNim('121140999'),
      ).resolves.toMatchObject({
        name: 'Budi',
        hasEmail: true,
      });
      await expect(service.lookupStudentByNim('  ')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      prisma.thesisStudent.findUnique.mockResolvedValueOnce(null);
      await expect(service.lookupStudentByNim('1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('listAdminSessions (admin session picker)', () => {
    const series = (overrides: Record<string, unknown> = {}) => ({
      id: 'act-1',
      title: 'Bimbingan Senin',
      category: 'Bimbingan',
      className: null,
      location: 'Ruang 1',
      dayOfWeek: 1,
      startDate: new Date('2026-08-24T00:00:00.000Z'),
      recurrenceWeeks: 16,
      startTime: '11:00',
      endTime: '13:00',
      quota: 1,
      asyncQuota: null,
      bimbinganMode: 'sync_luring',
      exceptions: [],
      bookings: [],
      ...overrides,
    });
    const booking = (id: string, date: string, extra = {}) => ({
      id,
      thesisStudentId: `s-${id}`,
      date: new Date(`${date}T00:00:00.000Z`),
      seatMode: null,
      noShowAt: null,
      cancelledAt: null,
      addedByDosenAt: null,
      ...extra,
    });

    it('lists past and future sessions, full or not, with occupancy and who holds a seat', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        series({
          bookings: [
            booking('a', '2026-08-31'),
            booking('b', '2026-08-31', { addedByDosenAt: new Date() }),
            booking('c', '2026-08-31', { noShowAt: new Date() }),
          ],
        }),
      ]);
      const list = await service.listAdminSessions('2026-08-24', '2026-09-15');
      expect(list.map((item) => item.date)).toEqual([
        '2026-08-24',
        '2026-08-31',
        '2026-09-07',
        '2026-09-14',
      ]);
      const past = list.find((item) => item.date === '2026-08-31')!;
      expect(past).toMatchObject({
        ended: true,
        bookedCount: 2,
        quota: 2,
        extraCount: 1,
        startTime: '11:00',
        endTime: '13:00',
      });
      // Voided seats are not "already registered".
      expect(past.bookedStudentIds.sort()).toEqual(['s-a', 's-b']);
      expect(list.find((item) => item.date === '2026-09-07')!.ended).toBe(
        false,
      );
      expect(prisma.scheduleActivity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: 'Bimbingan',
            // Published series, plus manual sessions (admin only).
            OR: [{ published: true }, { isManual: true }],
          }),
        }),
      );
    });

    it('drops cancelled dates and applies per-date overrides', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        series({
          exceptions: [
            {
              date: new Date('2026-08-31T00:00:00.000Z'),
              cancelled: true,
            },
            {
              date: new Date('2026-09-07T00:00:00.000Z'),
              cancelled: false,
              startTime: '08:00',
              endTime: '09:00',
              title: null,
              category: null,
              className: null,
              location: 'Lab',
              quota: null,
              asyncQuota: null,
            },
          ],
        }),
      ]);
      const list = await service.listAdminSessions('2026-08-31', '2026-09-08');
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        date: '2026-09-07',
        startTime: '08:00',
        location: 'Lab',
      });
    });

    it.each([
      ['2026-02-31', '2026-03-05', 'tidak valid'],
      ['2026-09-10', '2026-09-01', 'setelah'],
      ['2026-01-01', '2026-06-01', 'maksimal'],
    ])('refuses %s..%s', async (from, to, message) => {
      await expect(service.listAdminSessions(from, to)).rejects.toThrow(
        message,
      );
    });
  });

  it('does not let a dosen-added student use up a seat in the quota', async () => {
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'act-1',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startDate: new Date('2026-08-31T00:00:00.000Z'),
      recurrenceWeeks: 16,
      startTime: '11:00',
      endTime: '13:00',
      quota: 1,
      exceptions: [],
      bookings: [
        {
          id: 'extra',
          date: new Date('2026-09-07T00:00:00.000Z'),
          noShowAt: null,
          addedByDosenAt: new Date(),
        },
      ],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'normal' });

    await service.addBooking('act-1', {
      date: '2026-09-07',
      thesisStudentId: 'student-2',
    });

    expect(prisma.scheduleBooking.create).toHaveBeenCalled();
  });

  describe('the no-show sweep and a student added by the dosen', () => {
    const base = (extraFillUntil: Date | null) => ({
      id: 'extra-1',
      thesisStudentId: 'student-9',
      // Session started long ago, so the usual deadline has passed.
      date: new Date('2020-01-06T00:00:00.000Z'),
      extraFillUntil,
      scheduleActivity: {
        startTime: '09:00',
        endTime: '10:00',
        exceptions: [],
      },
      thesisStudent: {
        email: null,
        notifyEmailEnabled: false,
        locale: 'id',
        name: 'Budi',
        nim: '1',
      },
    });

    it('leaves the booking alone while its 24h window is open', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        base(new Date(Date.now() + 60 * 60 * 1000)),
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);
      expect(await service.cancelOverdueNoShowBookings()).toBe(0);
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
    });

    it('voids it once the window has passed without a riwayat', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([
        base(new Date(Date.now() - 60 * 1000)),
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);
      expect(await service.cancelOverdueNoShowBookings()).toBe(1);
      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalled();
    });
  });

  describe('cancelBookingByDosen', () => {
    const date = new Date('2026-09-07T00:00:00.000Z');
    const booking = (overrides: Record<string, unknown> = {}) => ({
      id: 'booking-1',
      scheduleActivityId: 'act-1',
      thesisStudentId: 'student-1',
      date,
      noShowAt: null,
      scheduleActivity: { category: 'Bimbingan' },
      ...overrides,
    });

    it('marks the booking cancelled and flags the riwayat so it stops counting', async () => {
      prisma.scheduleBooking.findFirst.mockResolvedValue(booking());
      prisma.scheduleBooking.updateMany.mockResolvedValue({ count: 1 });
      prisma.thesisProgress.updateMany.mockResolvedValue({ count: 1 });

      await service.cancelBookingByDosen('act-1', 'booking-1', '  sakit  ');

      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
        where: { id: 'booking-1', noShowAt: null },
        data: {
          noShowAt: expect.any(Date),
          cancelledAt: expect.any(Date),
          cancelledReason: 'sakit',
        },
      });
      expect(prisma.thesisProgress.updateMany).toHaveBeenCalledWith({
        where: { thesisStudentId: 'student-1', date, cancelledAt: null },
        data: { cancelledAt: expect.any(Date) },
      });
      expect(prisma.scheduleBooking.delete).not.toHaveBeenCalled();
    });

    it('refuses a booking that is not in that activity', async () => {
      prisma.scheduleBooking.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelBookingByDosen('act-1', 'nope'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses anything but a Bimbingan session', async () => {
      prisma.scheduleBooking.findFirst.mockResolvedValue(
        booking({ scheduleActivity: { category: 'Seminar TA' } }),
      );
      await expect(
        service.cancelBookingByDosen('act-1', 'booking-1'),
      ).rejects.toThrow('Hanya jadwal bimbingan');
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a booking that is already cancelled', async () => {
      prisma.scheduleBooking.findFirst.mockResolvedValue(
        booking({ noShowAt: new Date() }),
      );
      await expect(
        service.cancelBookingByDosen('act-1', 'booking-1'),
      ).rejects.toThrow('sudah dibatalkan');
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
    });

    it('cancels only once when two requests race', async () => {
      prisma.scheduleBooking.findFirst.mockResolvedValue(booking());
      prisma.scheduleBooking.updateMany.mockResolvedValue({ count: 0 });
      prisma.thesisProgress.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.cancelBookingByDosen('act-1', 'booking-1'),
      ).rejects.toThrow('sudah dibatalkan');
    });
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

  describe('hybrid activity and exception writes', () => {
    const baseDto = {
      title: 'Bimbingan',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      startDate: '2026-09-07',
      recurrenceWeeks: 4,
    };

    beforeEach(() => {
      prisma.scheduleActivity.create.mockImplementation(
        ({ data }: { data: unknown }) => Promise.resolve(data),
      );
      prisma.scheduleActivity.update.mockImplementation(
        ({ data }: { data: unknown }) => Promise.resolve(data),
      );
      prisma.scheduleActivity.findMany.mockResolvedValue([]);
      prisma.scheduleException.upsert.mockImplementation(
        ({ create }: { create: unknown }) => Promise.resolve(create),
      );
    });

    const existing = (bimbinganMode: string | null) => {
      prisma.scheduleActivity.findUnique.mockResolvedValue({
        id: 'a1',
        startTime: '09:00',
        endTime: '10:00',
        bimbinganMode,
        quota: 6,
        asyncQuota: 4,
        exceptions: [],
        bookings: [],
      });
    };

    const lastData = (fn: jest.Mock) =>
      (fn.mock.calls[0] as [{ data: Record<string, unknown> }])[0].data;

    it('create persists both quotas for a hybrid session', async () => {
      await service.create({
        ...baseDto,
        bimbinganMode: 'hybrid',
        quota: 6,
        asyncQuota: 4,
      });
      const data = lastData(prisma.scheduleActivity.create);
      expect(data.bimbinganMode).toBe('hybrid');
      expect(data.quota).toBe(6);
      expect(data.asyncQuota).toBe(4);
    });

    it('create forces asyncQuota to null for a non-hybrid mode', async () => {
      await service.create({
        ...baseDto,
        bimbinganMode: 'sync_luring',
        quota: 6,
        asyncQuota: 4,
      });
      expect(lastData(prisma.scheduleActivity.create).asyncQuota).toBeNull();
    });

    it('create without a mode forces asyncQuota to null', async () => {
      await service.create({ ...baseDto, asyncQuota: 4 });
      expect(lastData(prisma.scheduleActivity.create).asyncQuota).toBeNull();
    });

    it('update with a non-hybrid mode forces asyncQuota to null', async () => {
      existing('hybrid');
      await service.update('a1', { bimbinganMode: 'async', asyncQuota: 4 });
      expect(lastData(prisma.scheduleActivity.update).asyncQuota).toBeNull();
    });

    it('update nulls asyncQuota when leaving hybrid without sending it', async () => {
      existing('hybrid');
      await service.update('a1', { bimbinganMode: 'sync_daring' });
      expect(lastData(prisma.scheduleActivity.update).asyncQuota).toBeNull();
    });

    it('update uses the stored mode when the DTO omits it', async () => {
      existing('sync_luring');
      await service.update('a1', { asyncQuota: 4 });
      expect(lastData(prisma.scheduleActivity.update).asyncQuota).toBeNull();
    });

    it('update keeps asyncQuota for a stored hybrid mode when sent', async () => {
      existing('hybrid');
      await service.update('a1', { asyncQuota: 9 });
      expect(lastData(prisma.scheduleActivity.update).asyncQuota).toBe(9);
    });

    it('update leaves asyncQuota untouched while staying hybrid', async () => {
      existing('hybrid');
      await service.update('a1', { title: 'Baru' });
      const data = lastData(prisma.scheduleActivity.update);
      expect('asyncQuota' in data && data.asyncQuota !== undefined).toBe(false);
    });

    it('update with quota null and asyncQuota null clears both', async () => {
      existing('hybrid');
      await service.update('a1', { quota: null, asyncQuota: null });
      const data = lastData(prisma.scheduleActivity.update);
      expect(data.quota).toBeNull();
      expect(data.asyncQuota).toBeNull();
    });

    it('the DTOs accept null quotas but reject negatives', async () => {
      const ok = plainToInstance(UpdateScheduleActivityDto, {
        quota: null,
        asyncQuota: null,
        bimbinganMode: 'hybrid',
      });
      expect(await validate(ok)).toHaveLength(0);
      const bad = plainToInstance(UpdateScheduleActivityDto, {
        asyncQuota: -1,
      });
      expect(await validate(bad)).not.toHaveLength(0);
      const exOk = plainToInstance(CreateScheduleExceptionDto, {
        date: '2026-09-07',
        asyncQuota: 3,
      });
      expect(await validate(exOk)).toHaveLength(0);
      const exBad = plainToInstance(CreateScheduleExceptionDto, {
        date: '2026-09-07',
        asyncQuota: -2,
      });
      expect(await validate(exBad)).not.toHaveLength(0);
    });

    it('addException with only asyncQuota is an override, not a cancellation', async () => {
      existing('hybrid');
      await service.addException('a1', { date: '2026-09-07', asyncQuota: 3 });
      const args = (
        prisma.scheduleException.upsert.mock.calls[0] as [
          { create: Record<string, unknown>; update: Record<string, unknown> },
        ]
      )[0];
      expect(args.create.cancelled).toBe(false);
      expect(args.create.asyncQuota).toBe(3);
      expect(args.update.cancelled).toBe(false);
      expect(args.update.asyncQuota).toBe(3);
    });

    it('addException nulls an omitted asyncQuota on the update path', async () => {
      existing('hybrid');
      await service.addException('a1', { date: '2026-09-07', quota: 2 });
      const args = (
        prisma.scheduleException.upsert.mock.calls[0] as [
          { update: Record<string, unknown> },
        ]
      )[0];
      expect(args.update.quota).toBe(2);
      expect(args.update.asyncQuota).toBeNull();
    });

    it('addException with no override fields stays a cancellation', async () => {
      existing('hybrid');
      await service.addException('a1', { date: '2026-09-07' });
      const args = (
        prisma.scheduleException.upsert.mock.calls[0] as [
          { create: Record<string, unknown> },
        ]
      )[0];
      expect(args.create.cancelled).toBe(true);
    });
  });

  describe('hybrid booking gate', () => {
    const day = new Date('2026-09-07T00:00:00.000Z');
    const NOT_HYBRID = 'Mode bimbingan hanya bisa dipilih untuk sesi Hybrid.';
    const PICK_MODE = 'Pilih mode bimbingan: Sync Luring atau Async.';
    const LURING_FULL = 'Kuota Sync Luring sudah penuh';
    const ASYNC_FULL = 'Kuota Async sudah penuh';

    // One booking row on 7 Sep 2026; active unless overridden.
    const seat = (
      id: string,
      seatMode: string | null,
      overrides: Record<string, unknown> = {},
    ) => ({
      id,
      date: day,
      seatMode,
      noShowAt: null,
      cancelledAt: null,
      addedByDosenAt: null,
      createdAt: new Date('2026-09-01T01:00:00.000Z'),
      ...overrides,
    });
    // Monday 7 Sep 2026 is the 2nd weekly occurrence of this activity.
    const hybridActivity = (overrides: Record<string, unknown> = {}) => ({
      id: 'act-h',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      dayOfWeek: 1,
      startDate: new Date('2026-08-31T00:00:00.000Z'),
      recurrenceWeeks: 16,
      startTime: '11:00',
      endTime: '13:00',
      location: 'Ruang 1',
      quota: 1,
      asyncQuota: 1,
      exceptions: [],
      bookings: [],
      ...overrides,
    });
    const plainActivity = (overrides: Record<string, unknown> = {}) =>
      hybridActivity({
        bimbinganMode: 'sync_luring',
        asyncQuota: null,
        ...overrides,
      });
    const student = {
      id: 'student-9',
      nim: '121140999',
      name: 'Budi',
      email: 'budi@student.itera.ac.id',
      locale: 'id',
      status: 'Berjalan',
      scheme: 'Reguler',
    };
    const createdData = () => {
      const [[{ data }]] = prisma.scheduleBooking.create.mock.calls as [
        [{ data: Record<string, unknown> }],
      ];
      return data;
    };

    beforeEach(() => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student);
      prisma.scheduleBooking.findUnique.mockResolvedValue(null);
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'new-booking' });
      prisma.scheduleBooking.update.mockResolvedValue({ id: 'old' });
      prisma.scheduleBooking.delete.mockResolvedValue({ id: 'new-booking' });
      prisma.thesisProgress.updateMany.mockResolvedValue({ count: 0 });
    });

    describe('a non-hybrid session refuses a seat mode on every path', () => {
      it('self-book', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(plainActivity());
        await expect(
          service.selfBook(
            'act-h',
            '2026-09-07',
            'budi@student.itera.ac.id',
            undefined,
            'async',
          ),
        ).rejects.toThrow(NOT_HYBRID);
        expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
      });

      it('admin add', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(plainActivity());
        await expect(
          service.addBooking('act-h', {
            date: '2026-09-07',
            thesisStudentId: 'student-9',
            seatMode: 'sync_luring',
          }),
        ).rejects.toThrow(NOT_HYBRID);
        expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
      });

      it('extra add', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(plainActivity());
        await expect(
          service.addExtraBooking('act-h', '2026-09-07', '121140999', 'async'),
        ).rejects.toThrow(NOT_HYBRID);
        expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
        expect(prisma.scheduleBooking.update).not.toHaveBeenCalled();
      });

      it('invite accept ignores a stale host seat mode and stores null', async () => {
        prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
          id: 'invite-1',
          status: 'Pending',
          invitedStudentId: 'mate-1',
          invitedStudent: { id: 'mate-1', nim: '222', status: 'Berjalan' },
          hostBooking: {
            id: 'booking-host',
            scheduleActivityId: 'act-h',
            // Left over from when the session was still hybrid.
            seatMode: 'async',
            scheduleActivity: { bimbinganMode: 'sync_luring' },
            date: day,
            thesisStudent: { email: null },
          },
        });
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          plainActivity({
            quota: 5,
            bookings: [seat('booking-host', 'async')],
          }),
        );

        await service.respondToBookingInvite('raw-token', 'accept');

        expect(createdData()).toMatchObject({
          thesisStudentId: 'mate-1',
          originInviteId: 'invite-1',
          seatMode: null,
        });
      });
    });

    it('a hybrid session requires a seat mode on self-book and admin add', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
      await expect(
        service.selfBook('act-h', '2026-09-07', 'budi@student.itera.ac.id'),
      ).rejects.toThrow(PICK_MODE);
      await expect(
        service.addBooking('act-h', {
          date: '2026-09-07',
          thesisStudentId: 'student-9',
        }),
      ).rejects.toThrow(PICK_MODE);
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('self-book stores the chosen seat mode on a hybrid session', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
      await service.selfBook(
        'act-h',
        '2026-09-07',
        'budi@student.itera.ac.id',
        undefined,
        'async',
      );
      expect(createdData()).toMatchObject({
        thesisStudentId: 'student-9',
        seatMode: 'async',
      });
    });

    it('a full luring quota rejects luring with its own message while async still books', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({ bookings: [seat('b1', 'sync_luring')] }),
      );
      await expect(
        service.addBooking('act-h', {
          date: '2026-09-07',
          thesisStudentId: 'student-9',
          seatMode: 'sync_luring',
        }),
      ).rejects.toThrow(LURING_FULL);
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();

      await service.addBooking('act-h', {
        date: '2026-09-07',
        thesisStudentId: 'student-9',
        seatMode: 'async',
      });
      expect(createdData()).toMatchObject({ seatMode: 'async' });
    });

    it('a full async quota rejects async', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({ bookings: [seat('b1', 'async')] }),
      );
      await expect(
        service.addBooking('act-h', {
          date: '2026-09-07',
          thesisStudentId: 'student-9',
          seatMode: 'async',
        }),
      ).rejects.toThrow(ASYNC_FULL);
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('uses a per-date asyncQuota override for the async gate', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({
          asyncQuota: 5,
          exceptions: [
            { date: day, cancelled: false, quota: null, asyncQuota: 1 },
          ],
          bookings: [seat('b1', 'async')],
        }),
      );
      await expect(
        service.addBooking('act-h', {
          date: '2026-09-07',
          thesisStudentId: 'student-9',
          seatMode: 'async',
        }),
      ).rejects.toThrow(ASYNC_FULL);
    });

    it('dosen-added, no-show and cancelled bookings do not take a seat', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({
          bookings: [
            seat('extra', 'sync_luring', { addedByDosenAt: new Date() }),
            seat('gone', 'sync_luring', { noShowAt: new Date() }),
            seat('cancelled', 'sync_luring', {
              noShowAt: new Date(),
              cancelledAt: new Date(),
            }),
          ],
        }),
      );
      await service.addBooking('act-h', {
        date: '2026-09-07',
        thesisStudentId: 'student-9',
        seatMode: 'sync_luring',
      });
      expect(createdData()).toMatchObject({ seatMode: 'sync_luring' });
    });

    describe('post-write recount', () => {
      // In every case the in-memory pre-check passed (no bookings loaded);
      // findMany is what the database holds once the caller's row committed.
      const book = (seatMode?: 'sync_luring' | 'async') =>
        service.addBooking('act-h', {
          date: '2026-09-07',
          thesisStudentId: 'student-9',
          seatMode,
        });

      it('keeps the booking when the count after the write equals the quota', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          hybridActivity({ quota: 2 }),
        );
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('rival', 'sync_luring'),
          seat('new-booking', 'sync_luring'),
        ]);

        await expect(book('sync_luring')).resolves.toEqual({
          id: 'new-booking',
        });
        expect(prisma.scheduleBooking.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              scheduleActivityId: 'act-h',
              date: day,
              noShowAt: null,
              cancelledAt: null,
              addedByDosenAt: null,
            },
          }),
        );
        expect(prisma.scheduleBooking.delete).not.toHaveBeenCalled();
      });

      it('removes its own row and reports the mode full when the count is one over, even if its row is the oldest', async () => {
        // Commit inversion: this row was stamped first but committed last,
        // so it is the one that sees both rows and must give the seat up.
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('new-booking', 'sync_luring'),
          seat('rival', 'sync_luring', {
            createdAt: new Date('2026-09-01T01:00:01.000Z'),
          }),
        ]);

        await expect(book('sync_luring')).rejects.toThrow(LURING_FULL);
        expect(prisma.scheduleBooking.delete).toHaveBeenCalledTimes(1);
        expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({
          where: { id: 'new-booking' },
        });
      });

      it('reports the async message when async goes one over', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('rival', 'async'),
          seat('new-booking', 'async'),
        ]);

        await expect(book('async')).rejects.toThrow(ASYNC_FULL);
        expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({
          where: { id: 'new-booking' },
        });
      });

      it('does not let a seat of the other mode push a hybrid booking over', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('rival', 'async'),
          seat('new-booking', 'sync_luring'),
        ]);

        await expect(book('sync_luring')).resolves.toEqual({
          id: 'new-booking',
        });
        expect(prisma.scheduleBooking.delete).not.toHaveBeenCalled();
      });

      it('does let a seat of the same mode push a hybrid booking over', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('rival', 'sync_luring'),
          seat('new-booking', 'sync_luring'),
        ]);

        await expect(book('sync_luring')).rejects.toThrow(LURING_FULL);
        expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({
          where: { id: 'new-booking' },
        });
      });

      it('applies the single quota to a non-hybrid session', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(plainActivity());
        prisma.scheduleBooking.findMany.mockResolvedValue([
          seat('rival', null),
          seat('new-booking', null),
        ]);

        await expect(book()).rejects.toThrow('Kuota sudah penuh');
        expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({
          where: { id: 'new-booking' },
        });
      });

      it('skips the recount when the quota is unset (unlimited)', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          plainActivity({ quota: null }),
        );

        await expect(book()).resolves.toEqual({ id: 'new-booking' });
        expect(prisma.scheduleBooking.findMany).not.toHaveBeenCalled();
      });
    });

    it('invite accept gives the teammate the host seat mode', async () => {
      prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
        id: 'invite-1',
        status: 'Pending',
        invitedStudentId: 'mate-1',
        invitedStudent: { id: 'mate-1', nim: '222', status: 'Berjalan' },
        hostBooking: {
          id: 'booking-host',
          scheduleActivityId: 'act-h',
          seatMode: 'async',
          scheduleActivity: { bimbinganMode: 'hybrid' },
          date: day,
          thesisStudent: { email: null },
        },
      });
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({
          asyncQuota: 2,
          bookings: [seat('booking-host', 'async')],
        }),
      );

      await service.respondToBookingInvite('raw-token', 'accept');

      expect(createdData()).toMatchObject({
        thesisStudentId: 'mate-1',
        originInviteId: 'invite-1',
        seatMode: 'async',
      });
    });

    it('extra add defaults a hybrid session to luring', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
      await service.addExtraBooking('act-h', '2026-09-07', '121140999');
      expect(createdData()).toMatchObject({
        addedByDosenAt: expect.any(Date) as unknown,
        seatMode: 'sync_luring',
      });
    });

    it('extra add stores async when asked, still outside the quota', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({ bookings: [seat('b1', 'async')] }),
      );
      await service.addExtraBooking(
        'act-h',
        '2026-09-07',
        '121140999',
        'async',
      );
      expect(createdData()).toMatchObject({ seatMode: 'async' });
    });

    it('extra add sets the seat mode when reviving a cancelled booking', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        id: 'old',
        noShowAt: new Date(),
        seatMode: 'sync_luring',
      });
      await service.addExtraBooking(
        'act-h',
        '2026-09-07',
        '121140999',
        'async',
      );
      expect(prisma.scheduleBooking.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'old' },
          data: expect.objectContaining({ seatMode: 'async' }) as unknown,
        }),
      );
    });

    it('extra add on a non-hybrid session stores a null seat mode', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(plainActivity());
      await service.addExtraBooking('act-h', '2026-09-07', '121140999');
      expect(createdData()).toMatchObject({ seatMode: null });
    });

    it('self-book refuses a hybrid slot whose async quota is not set', async () => {
      prisma.scheduleActivity.findUnique.mockResolvedValue(
        hybridActivity({ asyncQuota: null }),
      );
      await expect(
        service.selfBook(
          'act-h',
          '2026-09-07',
          'budi@student.itera.ac.id',
          undefined,
          'sync_luring',
        ),
      ).rejects.toThrow(
        'Kuota bimbingan untuk tanggal ini belum diatur dosen pembimbing. Coba lagi nanti atau konfirmasi langsung via WhatsApp.',
      );
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    describe('emails and listings carry the booking effective mode', () => {
      it('extra add as Async emails the async mode', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        await service.addExtraBooking(
          'act-h',
          '2026-09-07',
          '121140999',
          'async',
        );
        expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'async' }),
        );
      });

      it('extra add without a mode on a hybrid session emails sync_luring', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        await service.addExtraBooking('act-h', '2026-09-07', '121140999');
        expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'sync_luring' }),
        );
      });

      it('extra add on a plain session emails the activity mode', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(
          plainActivity({ bimbinganMode: 'sync_daring' }),
        );
        await service.addExtraBooking('act-h', '2026-09-07', '121140999');
        expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'sync_daring' }),
        );
      });

      it('reviving a cancelled extra booking clears an old switch timestamp', async () => {
        prisma.scheduleActivity.findUnique.mockResolvedValue(hybridActivity());
        prisma.scheduleBooking.findUnique.mockResolvedValue({
          id: 'old',
          noShowAt: new Date(),
          seatModeChangedAt: new Date('2026-08-30T00:00:00.000Z'),
        });
        await service.addExtraBooking('act-h', '2026-09-07', '121140999');
        expect(prisma.scheduleBooking.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'old' },
            data: expect.objectContaining({
              seatMode: 'sync_luring',
              seatModeChangedAt: null,
            }),
          }),
        );
      });

      describe('Capstone invites', () => {
        const invitee = {
          id: 'mate-1',
          nim: '222',
          scheme: 'Capstone',
          email: 'mate@example.com',
          locale: 'id',
        };
        const invite = async (
          activity: Record<string, unknown>,
          hostSeatMode: string | null,
        ) => {
          prisma.thesisStudent.findUnique.mockImplementation(
            ({ where }: { where: { email?: string; nim?: string } }) =>
              where.email
                ? { ...student, scheme: 'Capstone' }
                : where.nim === '222'
                  ? invitee
                  : null,
          );
          prisma.scheduleActivity.findUnique.mockResolvedValue(activity);
          prisma.scheduleBooking.create.mockResolvedValue({
            id: 'booking-host',
            scheduleActivityId: 'act-h',
            date: day,
            seatMode: hostSeatMode,
          });
          prisma.scheduleBookingInvite.findUnique.mockResolvedValue(null);
          prisma.scheduleBookingInvite.create.mockResolvedValue({
            id: 'invite-1',
          });
          await service.selfBook(
            'act-h',
            '2026-09-07',
            'budi@student.itera.ac.id',
            ['222'],
            hostSeatMode ?? undefined,
          );
        };

        it('tells an invitee of an Async host seat the mode is async', async () => {
          await invite(hybridActivity(), 'async');
          expect(mailer.notifyStudentGroupInvite).toHaveBeenCalledWith(
            expect.objectContaining({ bimbinganMode: 'async' }),
          );
        });

        it('tells an invitee of a Sync Luring host seat the mode is sync_luring', async () => {
          await invite(hybridActivity(), 'sync_luring');
          expect(mailer.notifyStudentGroupInvite).toHaveBeenCalledWith(
            expect.objectContaining({ bimbinganMode: 'sync_luring' }),
          );
        });

        it('passes the activity mode for a plain session', async () => {
          await invite(plainActivity(), null);
          expect(mailer.notifyStudentGroupInvite).toHaveBeenCalledWith(
            expect.objectContaining({ bimbinganMode: 'sync_luring' }),
          );
        });
      });

      describe('booking lists', () => {
        const rows = [
          // Booked before the series became hybrid: nothing stored.
          seat('b1', null, { thesisStudent: { id: 's1' } }),
          seat('b2', 'async', { thesisStudent: { id: 's2' } }),
        ];

        it('a hybrid session gives every row a seat mode (missing reads as Sync Luring)', async () => {
          prisma.scheduleActivity.findUnique.mockResolvedValue({
            bimbinganMode: 'hybrid',
          });
          prisma.scheduleBooking.findMany.mockResolvedValue(rows);
          const byDate = await service.listBookings('act-h', '2026-09-07');
          expect(byDate.map((r) => r.seatMode)).toEqual([
            'sync_luring',
            'async',
          ]);
          const all = await service.listAllBookingsForActivity('act-h');
          expect(all.map((r) => r.seatMode)).toEqual(['sync_luring', 'async']);
        });

        it('a non-hybrid session gives every row a null seat mode', async () => {
          prisma.scheduleActivity.findUnique.mockResolvedValue({
            bimbinganMode: 'sync_luring',
          });
          prisma.scheduleBooking.findMany.mockResolvedValue(rows);
          const byDate = await service.listBookings('act-h', '2026-09-07');
          expect(byDate.map((r) => r.seatMode)).toEqual([null, null]);
          const all = await service.listAllBookingsForActivity('act-h');
          expect(all.map((r) => r.seatMode)).toEqual([null, null]);
        });
      });
    });
  });

  describe('switchSeatMode', () => {
    const day = new Date('2026-09-07T00:00:00.000Z');
    const NOW = new Date('2026-09-01T03:00:00.000Z');
    const NOT_HYBRID = 'Mode bimbingan hanya bisa dipilih untuk sesi Hybrid.';
    const CANCELLED = 'Sesi yang sudah dibatalkan tidak bisa diganti modenya.';
    const STARTED = 'Mode bimbingan hanya bisa diganti sebelum sesi dimulai.';
    const SAME = 'Kamu sudah memakai mode ini.';
    const LURING_FULL = 'Kuota Sync Luring sudah penuh';
    const CHANGED = 'Mode bimbingan baru saja berubah. Muat ulang halaman.';
    const EMAIL = 'budi@student.itera.ac.id';

    const student = {
      id: 'student-9',
      nim: '121140999',
      name: 'Budi',
      email: EMAIL,
      locale: 'id',
      status: 'Berjalan',
      notifyEmailEnabled: true,
    };
    // A booking row on `day`, active and someone else's unless overridden.
    const row = (
      id: string,
      seatMode: string | null,
      overrides: Record<string, unknown> = {},
    ) => ({
      id,
      date: day,
      seatMode,
      seatModeChangedAt: null,
      thesisStudentId: 'student-other',
      noShowAt: null,
      cancelledAt: null,
      addedByDosenAt: null,
      ...overrides,
    });
    // The student's own booking (async unless overridden) inside a hybrid
    // session with one seat per mode; `others` share the session.
    const load = (
      mine: Record<string, unknown> = {},
      activity: Record<string, unknown> = {},
      others: ReturnType<typeof row>[] = [],
    ) => {
      const own = row('booking-1', 'async', {
        thesisStudentId: 'student-9',
        ...mine,
      });
      prisma.scheduleBooking.findUnique.mockResolvedValue({
        ...own,
        scheduleActivity: {
          id: 'act-h',
          bimbinganMode: 'hybrid',
          startTime: '11:00',
          endTime: '13:00',
          location: 'Ruang 1',
          quota: 1,
          asyncQuota: 1,
          exceptions: [],
          ...activity,
          bookings: [...others, own],
        },
      });
    };
    const switchTo = (seatMode: 'sync_luring' | 'async') =>
      service.switchSeatMode('booking-1', EMAIL, seatMode);
    const expectNothingWritten = () => {
      expect(prisma.scheduleBooking.updateMany).not.toHaveBeenCalled();
      expect(mailer.notifyStudentSeatModeChanged).not.toHaveBeenCalled();
      expect(mailer.notifyAdminSeatModeChanged).not.toHaveBeenCalled();
    };

    beforeEach(() => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student);
      prisma.scheduleBooking.updateMany.mockResolvedValue({ count: 1 });
    });

    it('answers 404 for a booking that does not exist', async () => {
      prisma.scheduleBooking.findUnique.mockResolvedValue(null);
      await expect(switchTo('sync_luring')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expectNothingWritten();
    });

    it("answers 404 for someone else's booking, like self-cancel", async () => {
      load({ thesisStudentId: 'student-other' });
      await expect(switchTo('sync_luring')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.thesisStudent.findUnique).toHaveBeenCalledWith({
        where: { email: EMAIL },
      });
      expectNothingWritten();
    });

    it('refuses a student whose bimbingan is closed', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue({
        ...student,
        status: 'Selesai',
      });
      load();
      await expect(switchTo('sync_luring')).rejects.toThrow(
        'Bimbingan kamu sudah selesai',
      );
      expectNothingWritten();
    });

    it('refuses a session that is not hybrid, even with a stale seat mode on the booking', async () => {
      load({ seatMode: 'async' }, { bimbinganMode: 'sync_luring' });
      await expect(switchTo('sync_luring')).rejects.toThrow(NOT_HYBRID);
      load({ seatMode: 'sync_luring' }, { bimbinganMode: 'async' });
      await expect(switchTo('async')).rejects.toThrow(NOT_HYBRID);
      expectNothingWritten();
    });

    it('refuses a booking that was auto-cancelled or cancelled by the dosen', async () => {
      load({ noShowAt: new Date('2026-08-31T00:00:00.000Z') });
      await expect(switchTo('sync_luring')).rejects.toThrow(CANCELLED);
      load({ cancelledAt: new Date('2026-08-31T00:00:00.000Z') });
      await expect(switchTo('sync_luring')).rejects.toThrow(CANCELLED);
      expectNothingWritten();
    });

    it('refuses a date the dosen cancelled for everyone', async () => {
      load({}, { exceptions: [{ date: day, cancelled: true }] });
      await expect(switchTo('sync_luring')).rejects.toThrow(
        'Tanggal ini sedang dibatalkan',
      );
      expectNothingWritten();
    });

    it('refuses once the session has started', async () => {
      // 31 Aug 11:00 WIB is 04:00 UTC the day before "now".
      load({ date: new Date('2026-08-31T00:00:00.000Z') });
      await expect(switchTo('sync_luring')).rejects.toThrow(STARTED);
      // Exactly at the start counts as started: 1 Sep 10:00 WIB = now.
      load(
        { date: new Date('2026-09-01T00:00:00.000Z') },
        { startTime: '10:00' },
      );
      await expect(switchTo('sync_luring')).rejects.toThrow(STARTED);
      expectNothingWritten();
    });

    it('allows a switch before the series start time', async () => {
      // 1 Sep 11:00 WIB (04:00 UTC) is still ahead of now (03:00 UTC).
      load({ date: new Date('2026-09-01T00:00:00.000Z') });
      await expect(switchTo('sync_luring')).resolves.toMatchObject({
        seatMode: 'sync_luring',
      });
    });

    it('uses the per-date start time when it is earlier than the series time', async () => {
      const today = new Date('2026-09-01T00:00:00.000Z');
      // The series still says 11:00 WIB, but this date was moved to 09:00
      // WIB (02:00 UTC), which is already past.
      load(
        { date: today },
        {
          exceptions: [{ date: today, cancelled: false, startTime: '09:00' }],
        },
      );
      await expect(switchTo('sync_luring')).rejects.toThrow(STARTED);
      expectNothingWritten();
    });

    it('refuses the mode the booking already has', async () => {
      load({ seatMode: 'async' });
      await expect(switchTo('async')).rejects.toThrow(SAME);
      // An older hybrid row with no stored mode counts as Sync Luring.
      load({ seatMode: null });
      await expect(switchTo('sync_luring')).rejects.toThrow(SAME);
      expectNothingWritten();
    });

    describe('to Sync Luring', () => {
      it('refuses when every luring seat is taken', async () => {
        load({}, {}, [row('rival', 'sync_luring')]);
        await expect(switchTo('sync_luring')).rejects.toThrow(LURING_FULL);
        expectNothingWritten();
      });

      it('counts only active luring seats (not no-show, cancelled, dosen-added or async)', async () => {
        load({}, {}, [
          row('r1', 'sync_luring', { noShowAt: day }),
          row('r2', 'sync_luring', { cancelledAt: day }),
          row('r3', 'sync_luring', { addedByDosenAt: day }),
          row('r4', 'async'),
        ]);
        await expect(switchTo('sync_luring')).resolves.toMatchObject({
          seatMode: 'sync_luring',
        });
      });

      it('uses the per-date luring quota override', async () => {
        load({}, { exceptions: [{ date: day, cancelled: false, quota: 2 }] }, [
          row('rival', 'sync_luring'),
        ]);
        await expect(switchTo('sync_luring')).resolves.toMatchObject({
          quota: { luring: 2, async: 1 },
          booked: { luring: 2, async: 0 },
        });
      });

      it('refuses when the luring quota is not set', async () => {
        load({}, { quota: null });
        await expect(switchTo('sync_luring')).rejects.toThrow(LURING_FULL);
        expectNothingWritten();
      });

      it('writes with a guard on the current mode and returns the new counts', async () => {
        load({}, {}, [row('r1', 'async')]);
        await expect(switchTo('sync_luring')).resolves.toEqual({
          bookingId: 'booking-1',
          seatMode: 'sync_luring',
          quota: { luring: 1, async: 1 },
          booked: { luring: 1, async: 1 },
        });
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledTimes(1);
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
          where: {
            id: 'booking-1',
            seatMode: 'async',
            noShowAt: null,
            cancelledAt: null,
            scheduleActivity: { bimbinganMode: 'hybrid' },
          },
          data: { seatMode: 'sync_luring', seatModeChangedAt: NOW },
        });
      });

      it('recounts after the write and puts its own row back when it went over', async () => {
        load({ seatModeChangedAt: new Date('2026-08-30T00:00:00.000Z') });
        // A rival took the last luring seat between the check and the write.
        prisma.scheduleBooking.findMany.mockResolvedValue([
          row('rival', 'sync_luring'),
          row('booking-1', 'sync_luring'),
        ]);
        await expect(switchTo('sync_luring')).rejects.toThrow(LURING_FULL);
        expect(prisma.scheduleBooking.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              scheduleActivityId: 'act-h',
              date: day,
              noShowAt: null,
              cancelledAt: null,
              addedByDosenAt: null,
            },
          }),
        );
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledTimes(2);
        expect(prisma.scheduleBooking.updateMany).toHaveBeenLastCalledWith({
          where: { id: 'booking-1', seatMode: 'sync_luring' },
          data: {
            seatMode: 'async',
            seatModeChangedAt: new Date('2026-08-30T00:00:00.000Z'),
          },
        });
        expect(mailer.notifyStudentSeatModeChanged).not.toHaveBeenCalled();
        expect(mailer.notifyAdminSeatModeChanged).not.toHaveBeenCalled();
      });

      it('keeps the switch when the recount is within the quota', async () => {
        prisma.scheduleBooking.findMany.mockResolvedValue([
          row('booking-1', 'sync_luring'),
          row('other', 'async'),
        ]);
        load();
        await expect(switchTo('sync_luring')).resolves.toMatchObject({
          seatMode: 'sync_luring',
        });
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledTimes(1);
      });

      it('lets a dosen-added booking take luring without a free seat', async () => {
        load({ addedByDosenAt: new Date('2026-08-30T00:00:00.000Z') }, {}, [
          row('rival', 'sync_luring'),
        ]);
        await expect(switchTo('sync_luring')).resolves.toEqual({
          bookingId: 'booking-1',
          seatMode: 'sync_luring',
          quota: { luring: 1, async: 1 },
          booked: { luring: 1, async: 0 },
        });
        expect(prisma.scheduleBooking.findMany).not.toHaveBeenCalled();
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledTimes(1);
      });
    });

    describe('to Async', () => {
      it('is allowed even when the async quota is already full', async () => {
        load({ seatMode: 'sync_luring' }, {}, [row('rival', 'async')]);
        await expect(switchTo('async')).resolves.toEqual({
          bookingId: 'booking-1',
          seatMode: 'async',
          quota: { luring: 1, async: 1 },
          booked: { luring: 0, async: 2 },
        });
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith({
          where: {
            id: 'booking-1',
            seatMode: 'sync_luring',
            noShowAt: null,
            cancelledAt: null,
            scheduleActivity: { bimbinganMode: 'hybrid' },
          },
          data: { seatMode: 'async', seatModeChangedAt: NOW },
        });
        // No recount: async may go over its quota.
        expect(prisma.scheduleBooking.findMany).not.toHaveBeenCalled();
      });

      it('guards an older row with no stored mode on null', async () => {
        load({ seatMode: null });
        await switchTo('async');
        expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ seatMode: null }) as unknown,
          }),
        );
      });
    });

    it('reports a concurrent change when the guarded write matches nothing', async () => {
      load();
      prisma.scheduleBooking.updateMany.mockResolvedValue({ count: 0 });
      await expect(switchTo('sync_luring')).rejects.toThrow(CHANGED);
      await expect(switchTo('sync_luring')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      // No recount and no rollback: nothing of ours was written.
      expect(prisma.scheduleBooking.findMany).not.toHaveBeenCalled();
      expect(prisma.scheduleBooking.updateMany).toHaveBeenCalledTimes(2);
      expect(mailer.notifyStudentSeatModeChanged).not.toHaveBeenCalled();
      expect(mailer.notifyAdminSeatModeChanged).not.toHaveBeenCalled();
    });

    describe('emails', () => {
      it('tells the student and the admin what changed, with the per-date times', async () => {
        load(
          {},
          {
            exceptions: [
              {
                date: day,
                cancelled: false,
                startTime: '10:00',
                endTime: '12:00',
                location: 'Ruang 2',
              },
            ],
          },
          [row('r1', 'async')],
        );
        await switchTo('sync_luring');
        expect(mailer.notifyStudentSeatModeChanged).toHaveBeenCalledWith({
          to: EMAIL,
          locale: 'id',
          studentName: 'Budi',
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          fromMode: 'async',
          toMode: 'sync_luring',
          location: 'Ruang 2',
        });
        expect(mailer.notifyAdminSeatModeChanged).toHaveBeenCalledWith({
          studentName: 'Budi',
          nim: '121140999',
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          fromMode: 'async',
          toMode: 'sync_luring',
          remaining: { luring: 0, async: 0 },
        });
      });

      it('never reports a negative remaining count when async went over', async () => {
        load({ seatMode: 'sync_luring' }, {}, [row('rival', 'async')]);
        await switchTo('async');
        expect(mailer.notifyAdminSeatModeChanged).toHaveBeenCalledWith(
          expect.objectContaining({
            fromMode: 'sync_luring',
            toMode: 'async',
            remaining: { luring: 1, async: 0 },
          }),
        );
      });

      it('skips the student email when they turned email notifications off', async () => {
        prisma.thesisStudent.findUnique.mockResolvedValue({
          ...student,
          notifyEmailEnabled: false,
        });
        load();
        await switchTo('sync_luring');
        expect(mailer.notifyStudentSeatModeChanged).not.toHaveBeenCalled();
        expect(mailer.notifyAdminSeatModeChanged).toHaveBeenCalledTimes(1);
      });

      it('does not fail the switch when an email fails', async () => {
        mailer.notifyStudentSeatModeChanged.mockRejectedValueOnce(
          new Error('smtp down'),
        );
        mailer.notifyAdminSeatModeChanged.mockRejectedValueOnce(
          new Error('smtp down'),
        );
        load();
        await expect(switchTo('sync_luring')).resolves.toMatchObject({
          seatMode: 'sync_luring',
        });
      });
    });

    it('the request body only accepts the two seat modes', async () => {
      for (const [seatMode, ok] of [
        ['sync_luring', true],
        ['async', true],
        ['hybrid', false],
        ['sync_daring', false],
        [undefined, false],
      ] as const) {
        const dto = plainToInstance(SwitchSeatModeDto, {
          email: EMAIL,
          seatMode,
        });
        const errors = await validate(dto);
        expect(errors.length === 0).toBe(ok);
      }
    });
  });
  describe('hybrid occurrences, open-slot checks and availability', () => {
    const DAY = new Date('2026-09-07T00:00:00.000Z');
    const seat = (
      seatMode: string | null,
      extra: Record<string, unknown> = {},
      date = DAY,
    ) => ({
      date,
      seatMode,
      noShowAt: null,
      cancelledAt: null,
      addedByDosenAt: null,
      ...extra,
    });
    const activity = (extra: Record<string, unknown> = {}) => ({
      id: 'schedule-hybrid',
      title: 'Bimbingan Hybrid',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      className: null,
      location: 'Ruang 3',
      startDate: new Date('2026-09-07T00:00:00.000Z'),
      recurrenceWeeks: 2,
      order: 0,
      published: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      quota: 6,
      asyncQuota: 4,
      exceptions: [],
      bookings: [],
      ...extra,
    });
    const range = () =>
      service.findPublishedOccurrences('2026-09-01', '2026-09-30');

    it('reports both quotas, an exception override per quota, and per-mode seat counts', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        activity({
          exceptions: [
            {
              date: new Date('2026-09-14T00:00:00.000Z'),
              cancelled: false,
              quota: null,
              asyncQuota: 9,
            },
          ],
          bookings: [
            seat('sync_luring'),
            seat('sync_luring'),
            seat('async'),
            // Not seats: no-show, cancelled, added by the dosen.
            seat('async', { noShowAt: new Date() }),
            seat('sync_luring', { cancelledAt: new Date() }),
            seat('async', { addedByDosenAt: new Date() }),
          ],
        }),
      ]);
      const [first, second] = await range();
      expect(first).toMatchObject({
        quota: 6,
        asyncQuota: 5,
        bookedCount: 4,
        bookedCountLuring: 2,
        bookedCountAsync: 2,
        bimbinganMode: 'hybrid',
      });
      expect(second).toMatchObject({
        quota: 6,
        asyncQuota: 9,
        bookedCount: 0,
        bookedCountLuring: 0,
        bookedCountAsync: 0,
      });
    });

    it('a booking with no stored seat mode counts as Sync Luring on a hybrid session', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        activity({ bookings: [seat(null)] }),
      ]);
      const [first] = await range();
      expect(first).toMatchObject({
        bookedCount: 1,
        bookedCountLuring: 1,
        bookedCountAsync: 0,
      });
    });

    it('a non-hybrid session has no async quota or per-mode counts, and ignores a stale seat mode', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        activity({
          bimbinganMode: 'sync_luring',
          asyncQuota: 4,
          bookings: [
            seat('async'),
            seat(null),
            seat(null, { cancelledAt: new Date() }),
          ],
        }),
      ]);
      const [first] = await range();
      expect(first).toMatchObject({
        quota: 6,
        asyncQuota: null,
        bookedCount: 2,
        bookedCountLuring: 0,
        bookedCountAsync: 0,
      });
    });

    it('a cancelled booking no longer counts toward bookedCount', async () => {
      prisma.scheduleActivity.findMany.mockResolvedValue([
        activity({
          bimbinganMode: 'sync_luring',
          asyncQuota: null,
          bookings: [seat(null), seat(null, { cancelledAt: new Date() })],
        }),
      ]);
      const [first] = await range();
      expect(first.bookedCount).toBe(1);
    });

    describe('missing-quota alerts', () => {
      const dayKey = () => {
        const now = new Date();
        return new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
            2 * 24 * 60 * 60 * 1000,
        )
          .toISOString()
          .slice(0, 10);
      };
      const target = (extra: Record<string, unknown>) => {
        const key = dayKey();
        const jsDay = new Date(`${key}T00:00:00.000Z`).getUTCDay();
        return activity({
          dayOfWeek: jsDay === 0 ? 7 : jsDay,
          startDate: new Date(`${key}T00:00:00.000Z`),
          recurrenceWeeks: 1,
          ...extra,
        });
      };

      it('fires for a hybrid session with only the async quota unset', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          target({ quota: 6, asyncQuota: null }),
        ]);
        await expect(service.getMissingQuotaAlerts()).resolves.toHaveLength(1);
      });

      it('fires for a hybrid session with only the luring quota unset', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          target({ quota: null, asyncQuota: 4 }),
        ]);
        await expect(service.getMissingQuotaAlerts()).resolves.toHaveLength(1);
      });

      it('stays quiet once both quotas are set, and an exception can fill the gap', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          target({ quota: 6, asyncQuota: 4 }),
          target({
            id: 'schedule-hybrid-2',
            quota: 6,
            asyncQuota: null,
            exceptions: [
              {
                date: new Date(`${dayKey()}T00:00:00.000Z`),
                cancelled: false,
                quota: null,
                asyncQuota: 2,
              },
            ],
          }),
        ]);
        await expect(service.getMissingQuotaAlerts()).resolves.toEqual([]);
      });

      it('a non-hybrid session still only needs its regular quota', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          target({ bimbinganMode: 'async', quota: 3, asyncQuota: null }),
          target({ id: 'x', bimbinganMode: 'async', quota: null }),
        ]);
        const alerts = await service.getMissingQuotaAlerts();
        expect(alerts).toHaveLength(1);
      });
    });

    describe('availability announcement', () => {
      const notifications = {
        findUnique: jest.fn(),
        create: jest.fn(),
      };
      const announce = () =>
        (
          service as unknown as {
            announceUpcomingAvailability(): Promise<void>;
          }
        ).announceUpcomingAvailability();
      const mailerWithAvailability = mailer as typeof mailer & {
        notifyStudentsScheduleAvailable: jest.Mock;
      };

      beforeEach(() => {
        (
          prisma as unknown as { scheduleAvailabilityNotification: unknown }
        ).scheduleAvailabilityNotification = notifications;
        (
          prisma as unknown as {
            thesisStudent: { findMany: jest.Mock };
          }
        ).thesisStudent.findMany = jest
          .fn()
          .mockResolvedValue([
            { email: 'a@student.itera.ac.id', locale: 'id' },
          ]);
        mailerWithAvailability.notifyStudentsScheduleAvailable = jest
          .fn()
          .mockResolvedValue(undefined);
        notifications.findUnique.mockResolvedValue(null);
        notifications.create.mockResolvedValue({});
      });

      it('waits for a hybrid session until both quotas are set', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          activity({ asyncQuota: null }),
        ]);
        await announce();
        expect(notifications.create).not.toHaveBeenCalled();
        expect(
          mailerWithAvailability.notifyStudentsScheduleAvailable,
        ).not.toHaveBeenCalled();
      });

      it('announces a hybrid session once both quotas are set, with both in the email', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          activity({ recurrenceWeeks: 1 }),
        ]);
        await announce();
        expect(notifications.create).toHaveBeenCalledTimes(1);
        // The stored bell row keeps the luring quota; no schema change.
        expect(notifications.create.mock.calls[0][0].data).toMatchObject({
          scheduleActivityId: 'schedule-hybrid',
          quota: 6,
        });
        const call =
          mailerWithAvailability.notifyStudentsScheduleAvailable.mock
            .calls[0][0];
        expect(call.activities).toEqual([
          expect.objectContaining({
            date: '2026-09-07',
            quota: 6,
            asyncQuota: 4,
          }),
        ]);
      });

      it('a non-hybrid session is announced with a null async quota', async () => {
        prisma.scheduleActivity.findMany.mockResolvedValue([
          activity({
            bimbinganMode: 'sync_luring',
            asyncQuota: 4,
            recurrenceWeeks: 1,
          }),
        ]);
        await announce();
        const call =
          mailerWithAvailability.notifyStudentsScheduleAvailable.mock
            .calls[0][0];
        expect(call.activities[0]).toMatchObject({
          quota: 6,
          asyncQuota: null,
        });
      });
    });
  });

  describe('hybrid student bookings, invites and reminders', () => {
    const DAY = new Date('2026-09-07T00:00:00.000Z');
    const EMAIL = 'budi@student.itera.ac.id';
    const student = {
      id: 'student-9',
      nim: '121140999',
      name: 'Budi',
      email: EMAIL,
      locale: 'id',
      status: 'Berjalan',
      notifyReminderEnabled: true,
    };
    const act = (extra: Record<string, unknown> = {}) => ({
      id: 'act-h',
      title: 'Bimbingan Hybrid',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      startTime: '11:00',
      endTime: '13:00',
      className: null,
      location: 'Ruang 1',
      quota: 2,
      asyncQuota: 3,
      exceptions: [] as Record<string, unknown>[],
      ...extra,
    });
    let seq = 0;
    // A booking row on DAY; createdAt rises with each call unless overridden.
    const bk = (
      id: string,
      seatMode: string | null,
      extra: Record<string, unknown> = {},
    ) => ({
      id,
      scheduleActivityId: 'act-h',
      date: DAY,
      seatMode,
      seatModeChangedAt: null,
      thesisStudentId: 'someone',
      createdAt: new Date(Date.UTC(2026, 8, 1, 0, 0, seq++)),
      noShowAt: null,
      cancelledAt: null,
      addedByDosenAt: null,
      lateFillUntil: null,
      cancelledReason: null,
      originInviteId: null,
      ...extra,
    });

    describe('listMyBookings', () => {
      // `mine` are the student's own rows (each gets the activity); `slot`
      // is every booking on the same slot, returned by the sibling query.
      const load = (
        mine: ReturnType<typeof bk>[],
        slot: ReturnType<typeof bk>[],
        activity = act(),
      ) => {
        prisma.thesisStudent.findUnique.mockResolvedValue(student);
        prisma.scheduleBookingInvite.findMany.mockResolvedValue([]);
        prisma.scheduleBooking.findMany.mockImplementation(
          (args: { where: { thesisStudentId?: string } }) =>
            Promise.resolve(
              args.where.thesisStudentId
                ? mine.map((b) => ({ ...b, scheduleActivity: activity }))
                : slot,
            ),
        );
      };
      const mine = (seatMode: string | null, extra = {}) =>
        bk('mine', seatMode, { thesisStudentId: 'student-9', ...extra });

      it("numbers a hybrid booking among the active seats of its own mode and returns that mode's quota", async () => {
        const a1 = bk('a1', 'async');
        const l1 = bk('l1', 'sync_luring');
        const me = mine('async');
        const l2 = bk('l2', 'sync_luring');
        load([me], [a1, l1, me, l2]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item).toMatchObject({
          bimbinganMode: 'hybrid',
          seatMode: 'async',
          order: 2,
          quota: 3,
          asyncQuota: 3,
        });
      });

      it('gives a luring booking its luring position and the luring quota', async () => {
        const a1 = bk('a1', 'async');
        const me = mine('sync_luring');
        load([me], [a1, me]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item).toMatchObject({
          seatMode: 'sync_luring',
          order: 1,
          quota: 2,
          asyncQuota: 3,
        });
      });

      it('skips no-show, cancelled and dosen-added rows when counting', async () => {
        const stamp = new Date('2026-09-02T00:00:00.000Z');
        // All earlier than the student's own booking, so counting any of
        // them would push the student's position up.
        const earlier = new Date('2026-08-31T00:00:00.000Z');
        const noShow = bk('a0', 'async', {
          createdAt: earlier,
          noShowAt: stamp,
        });
        const cancelled = bk('a1', 'async', {
          createdAt: earlier,
          cancelledAt: stamp,
        });
        const extra = bk('a2', 'async', {
          createdAt: earlier,
          addedByDosenAt: stamp,
        });
        const me = mine('async', {
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
        });
        load([me], [noShow, cancelled, extra, me]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.order).toBe(1);
      });

      it('counts only the active earlier seat ahead of the student', async () => {
        const stamp = new Date('2026-09-02T00:00:00.000Z');
        const earlier = new Date('2026-08-31T00:00:00.000Z');
        const noShow = bk('a0', 'async', {
          createdAt: earlier,
          noShowAt: stamp,
        });
        const active = bk('a1', 'async', { createdAt: earlier });
        const me = mine('async', {
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
        });
        load([me], [noShow, active, me]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.order).toBe(2);
      });

      it('ranks a booking that switched into async after an earlier async booking', async () => {
        // "me" booked first (createdAt 08-30) as luring, then switched to
        // async on 09-02, after "a1" took its async seat on 09-01.
        const a1 = bk('a1', 'async', {
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
        });
        const me = mine('async', {
          createdAt: new Date('2026-08-30T00:00:00.000Z'),
          seatModeChangedAt: new Date('2026-09-02T00:00:00.000Z'),
        });
        load([me], [me, a1]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.order).toBe(2);
      });

      it('ranks a never-switched booking by createdAt', async () => {
        const a1 = bk('a1', 'async', {
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
        });
        const me = mine('async', {
          createdAt: new Date('2026-08-30T00:00:00.000Z'),
        });
        load([me], [me, a1]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.order).toBe(1);
      });

      it('orders rows created at the same instant by id', async () => {
        const same = new Date('2026-09-01T00:00:00.000Z');
        const tie = bk('zz', 'async', { createdAt: same });
        const me = mine('async', { id: 'bb', createdAt: same });
        const other = mine('async', { id: 'cc', createdAt: same });
        load([me], [tie, me, other]);

        const [item] = await service.listMyBookings(EMAIL);

        // "bb" sorts before "cc" and "zz" at the same createdAt.
        expect(item.order).toBe(1);
      });

      it('gives an inactive or dosen-added row of the student order 0', async () => {
        const stamp = new Date('2026-09-02T00:00:00.000Z');
        const noShow = mine('async', { id: 'n', noShowAt: stamp });
        const extra = mine('async', {
          id: 'e',
          date: new Date('2026-09-14T00:00:00.000Z'),
          addedByDosenAt: stamp,
        });
        load([noShow, extra], [noShow, extra]);

        const items = await service.listMyBookings(EMAIL);

        expect(items.map((i) => i.order)).toEqual([0, 0]);
      });

      it('counts a non-hybrid slot as one list and shows the single quota', async () => {
        const first = bk('s1', null);
        const me = mine(null);
        const stale = bk('s2', 'async');
        load([me], [first, me, stale], act({ bimbinganMode: 'sync_luring' }));

        const [item] = await service.listMyBookings(EMAIL);

        expect(item).toMatchObject({
          bimbinganMode: 'sync_luring',
          seatMode: null,
          order: 2,
          quota: 2,
          asyncQuota: null,
          switchableUntil: null,
        });
      });

      it('ignores a stale seat mode once the session is no longer hybrid', async () => {
        const me = mine('async');
        load([me], [me], act({ bimbinganMode: 'sync_daring' }));

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.seatMode).toBeNull();
        expect(item.switchableUntil).toBeNull();
      });

      it('applies an exception quota override to each mode', async () => {
        const me = mine('async');
        load(
          [me],
          [me],
          act({
            exceptions: [
              { date: DAY, quota: 5, asyncQuota: 7, startTime: null },
            ],
          }),
        );

        const [item] = await service.listMyBookings(EMAIL);

        expect(item).toMatchObject({ quota: 7, asyncQuota: 7 });
      });

      it('returns switchableUntil as the start instant while it is still ahead', async () => {
        const me = mine('sync_luring');
        load([me], [me]);

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.switchableUntil).toBe('2026-09-07T04:00:00.000Z');
      });

      it('uses the per-date start time override for switchableUntil', async () => {
        const me = mine('sync_luring');
        load(
          [me],
          [me],
          act({
            exceptions: [
              { date: DAY, quota: null, asyncQuota: null, startTime: '08:00' },
            ],
          }),
        );

        const [item] = await service.listMyBookings(EMAIL);

        expect(item.switchableUntil).toBe('2026-09-07T01:00:00.000Z');
      });

      it('returns switchableUntil null once the session has started', async () => {
        jest.setSystemTime(new Date('2026-09-07T04:00:00.000Z'));
        try {
          const me = mine('sync_luring');
          load([me], [me]);

          const [item] = await service.listMyBookings(EMAIL);

          expect(item.switchableUntil).toBeNull();
        } finally {
          jest.setSystemTime(new Date('2026-09-01T03:00:00.000Z'));
        }
      });

      it('returns switchableUntil null for a cancelled or no-show booking', async () => {
        const stamp = new Date('2026-09-02T00:00:00.000Z');
        const cancelled = mine('async', { id: 'c', cancelledAt: stamp });
        const noShow = mine('async', {
          id: 'n',
          date: new Date('2026-09-14T00:00:00.000Z'),
          noShowAt: stamp,
        });
        load([cancelled, noShow], [cancelled, noShow]);

        const items = await service.listMyBookings(EMAIL);

        expect(items.map((i) => i.switchableUntil)).toEqual([null, null]);
      });
    });

    describe('getBookingInvite', () => {
      it('returns the activity mode and the host seat mode', async () => {
        prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
          status: 'Pending',
          hostBooking: {
            date: DAY,
            seatMode: 'async',
            thesisStudent: { name: 'Host', nim: '111' },
            scheduleActivity: act(),
          },
          invitedStudent: { name: null, nim: '222' },
        });

        const invite = await service.getBookingInvite('raw-token');

        expect(invite).toMatchObject({
          bimbinganMode: 'hybrid',
          seatMode: 'async',
        });
      });

      it('returns a null seat mode for a session that is not hybrid', async () => {
        prisma.scheduleBookingInvite.findUnique.mockResolvedValue({
          status: 'Pending',
          hostBooking: {
            date: DAY,
            seatMode: 'async',
            thesisStudent: { name: 'Host', nim: '111' },
            scheduleActivity: act({ bimbinganMode: 'sync_luring' }),
          },
          invitedStudent: { name: null, nim: '222' },
        });

        const invite = await service.getBookingInvite('raw-token');

        expect(invite).toMatchObject({
          bimbinganMode: 'sync_luring',
          seatMode: null,
        });
      });
    });

    describe('reminders carry the booking effective mode', () => {
      const mailerWithReminders = {
        notifyStudentFillReminder: jest.fn().mockResolvedValue(undefined),
        notifyStudentSessionReminder: jest.fn().mockResolvedValue(undefined),
      };
      const reminderService = new ScheduleActivitiesService(
        prisma as never,
        mailerWithReminders as never,
        thesisStudentsService as never,
      );
      // 10:30 WIB, 30 minutes before the 11:00 start.
      const NEAR_START = new Date('2026-09-07T03:30:00.000Z');
      const candidate = (seatMode: string | null, activity = act()) => ({
        ...bk('b1', seatMode),
        thesisStudentId: 'student-9',
        thesisStudent: student,
        scheduleActivity: activity,
      });

      beforeEach(() => {
        jest.setSystemTime(NEAR_START);
        prisma.scheduleBooking.update.mockResolvedValue({});
      });
      afterEach(() => {
        jest.setSystemTime(new Date('2026-09-01T03:00:00.000Z'));
      });

      const fillCandidate = (seatMode: string | null, activity = act()) => ({
        ...candidate(seatMode, activity),
        fillDeadlineHours: 24,
        fillReminderHours: null,
        fillReminder48SentAt: null,
        fillReminder27SentAt: null,
      });
      // 26 hours before the 11:00 WIB start -> inside the second reminder window.
      const BEFORE_DEADLINE = new Date('2026-09-06T02:00:00.000Z');

      it('fill reminder: a hybrid async booking gets async', async () => {
        jest.setSystemTime(BEFORE_DEADLINE);
        prisma.scheduleBooking.findMany.mockResolvedValue([
          fillCandidate('async'),
        ]);
        prisma.thesisProgress.findUnique.mockResolvedValue(null);

        await reminderService.sendFillRiwayatReminders();

        expect(
          mailerWithReminders.notifyStudentFillReminder,
        ).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'async' }),
        );
      });

      it('fill reminder: a hybrid luring booking gets sync_luring', async () => {
        jest.setSystemTime(BEFORE_DEADLINE);
        prisma.scheduleBooking.findMany.mockResolvedValue([
          fillCandidate('sync_luring'),
        ]);
        prisma.thesisProgress.findUnique.mockResolvedValue(null);

        await reminderService.sendFillRiwayatReminders();

        expect(
          mailerWithReminders.notifyStudentFillReminder,
        ).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'sync_luring' }),
        );
      });

      it('fill reminder: a non-hybrid session keeps its own mode', async () => {
        jest.setSystemTime(BEFORE_DEADLINE);
        prisma.scheduleBooking.findMany.mockResolvedValue([
          fillCandidate(null, act({ bimbinganMode: 'sync_daring' })),
        ]);
        prisma.thesisProgress.findUnique.mockResolvedValue(null);

        await reminderService.sendFillRiwayatReminders();

        expect(
          mailerWithReminders.notifyStudentFillReminder,
        ).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'sync_daring' }),
        );
      });

      it('session reminder: a hybrid async booking gets async', async () => {
        prisma.scheduleBooking.findMany.mockResolvedValue([candidate('async')]);
        prisma.thesisProgress.findUnique.mockResolvedValue({ id: 'p1' });

        await reminderService.sendSessionReadyReminders();

        expect(
          mailerWithReminders.notifyStudentSessionReminder,
        ).toHaveBeenCalledWith(
          expect.objectContaining({ bimbinganMode: 'async' }),
        );
      });

      it('session reminder: a hybrid luring booking gets sync_luring, never hybrid', async () => {
        prisma.scheduleBooking.findMany.mockResolvedValue([
          candidate('sync_luring'),
        ]);
        prisma.thesisProgress.findUnique.mockResolvedValue({ id: 'p1' });

        await reminderService.sendSessionReadyReminders();

        const call =
          mailerWithReminders.notifyStudentSessionReminder.mock.calls[0][0];
        expect(call.bimbinganMode).toBe('sync_luring');
      });
    });
  });

  describe('bimbingan block and the 24-hour booking cut-off', () => {
    const student = (over: Record<string, unknown> = {}) => ({
      id: 'student-1',
      email: 'siswa@example.com',
      status: 'Berjalan',
      scheme: 'Reguler',
      bimbinganBlockedAt: null,
      bimbinganBlockedUntil: null,
      bimbinganBlockPermanent: false,
      ...over,
    });
    const open = (startsInHours: number, mode: string | null = null) => {
      const start = new Date(Date.now() + startsInHours * 60 * 60 * 1000);
      // Bookings store the WIB calendar date; the activity time is WIB wall-clock.
      const wib = new Date(start.getTime() + 7 * 60 * 60 * 1000).toISOString();
      prisma.scheduleActivity.findUnique.mockResolvedValue({
        id: 'schedule-bimbingan-senin',
        category: 'Bimbingan',
        isManual: false,
        quota: 5,
        bimbinganMode: mode,
        startTime: wib.slice(11, 16),
        endTime: '23:59',
        exceptions: [],
        bookings: [],
      });
      return wib.slice(0, 10);
    };

    it('refuses a student under a temporary block', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(
        student({
          bimbinganBlockedAt: new Date(Date.now() - 60_000),
          bimbinganBlockedUntil: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        }),
      );
      const date = open(72);

      await expect(
        service.selfBook('schedule-bimbingan-senin', date, 'siswa@example.com'),
      ).rejects.toThrow('diblokir sementara');
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('refuses a student under a permanent block, whatever the end time says', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(
        student({
          bimbinganBlockedAt: new Date(Date.now() - 60_000),
          bimbinganBlockedUntil: new Date(Date.now() - 1000),
          bimbinganBlockPermanent: true,
        }),
      );
      const date = open(72);

      await expect(
        service.selfBook('schedule-bimbingan-senin', date, 'siswa@example.com'),
      ).rejects.toThrow('Hubungi dosen pembimbing untuk membuka blokir');
    });

    it('lets a student book again once a temporary block has lapsed', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(
        student({
          bimbinganBlockedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
          bimbinganBlockedUntil: new Date(Date.now() - 24 * 60 * 60 * 1000),
        }),
      );
      const date = open(72);
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'b1' });

      await service.selfBook(
        'schedule-bimbingan-senin',
        date,
        'siswa@example.com',
      );

      expect(prisma.scheduleBooking.create).toHaveBeenCalled();
    });

    it('closes booking 24 hours before the session', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student());
      const date = open(20);

      await expect(
        service.selfBook('schedule-bimbingan-senin', date, 'siswa@example.com'),
      ).rejects.toThrow('24 jam sebelum jadwal dimulai');
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('keeps an async session open inside the last 24 hours', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student());
      const date = open(3, 'async');
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'b3' });

      await service.selfBook(
        'schedule-bimbingan-senin',
        date,
        'siswa@example.com',
      );

      expect(prisma.scheduleBooking.create).toHaveBeenCalled();
    });

    it('closes an async session once its window has ended', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student());
      // Started 30 hours ago, so its window (until 23:59 that day) is over.
      const date = open(-30, 'async');

      await expect(
        service.selfBook('schedule-bimbingan-senin', date, 'siswa@example.com'),
      ).rejects.toThrow();
      expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
    });

    it('still closes a hybrid session 24 hours before it starts', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student());
      const date = open(20, 'hybrid');

      await expect(
        service.selfBook('schedule-bimbingan-senin', date, 'siswa@example.com'),
      ).rejects.toThrow('24 jam sebelum jadwal dimulai');
    });

    it('still accepts a booking more than 24 hours before the session', async () => {
      prisma.thesisStudent.findUnique.mockResolvedValue(student());
      const date = open(30);
      prisma.scheduleBooking.create.mockResolvedValue({ id: 'b2' });

      await service.selfBook(
        'schedule-bimbingan-senin',
        date,
        'siswa@example.com',
      );

      expect(prisma.scheduleBooking.create).toHaveBeenCalled();
    });
  });

  describe('fill-riwayat reminders (48h and 27h)', () => {
    const SESSION_START = new Date('2026-11-20T02:00:00.000Z'); // 09:00 WIB
    const hoursBefore = (hours: number) =>
      new Date(SESSION_START.getTime() - hours * 60 * 60 * 1000);
    const row = (over: Record<string, unknown> = {}) => ({
      id: 'booking-r',
      thesisStudentId: 'student-1',
      date: new Date('2026-11-20T00:00:00.000Z'),
      createdAt: hoursBefore(120),
      fillDeadlineHours: 24,
      fillReminder48SentAt: null,
      fillReminder27SentAt: null,
      unfilledReminderSentAt: null,
      seatMode: null,
      scheduleActivity: {
        startTime: '09:00',
        endTime: '10:00',
        location: null,
        bimbinganMode: null,
        exceptions: [],
      },
      thesisStudent: {
        email: 'siswa@example.com',
        name: 'Siswa',
        nim: '1',
        locale: 'id',
        notifyReminderEnabled: true,
      },
      ...over,
    });
    const mailerWithReminder = Object.assign(mailer, {
      notifyStudentFillReminder: jest.fn().mockResolvedValue(undefined),
    });

    afterEach(() => jest.useRealTimers());

    it('sends the 48-hour reminder, then marks it sent', async () => {
      jest.useFakeTimers().setSystemTime(hoursBefore(47));
      prisma.scheduleBooking.findMany.mockResolvedValue([row()]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      expect(await service.sendFillRiwayatReminders()).toBe(1);

      expect(mailerWithReminder.notifyStudentFillReminder).toHaveBeenCalledWith(
        expect.objectContaining({ stage: 'first', deadline: hoursBefore(24) }),
      );
      expect(prisma.scheduleBooking.update).toHaveBeenCalledWith({
        where: { id: 'booking-r' },
        data: { fillReminder48SentAt: expect.any(Date) },
      });
    });

    it('sends the 27-hour reminder to a student who has still not filled it', async () => {
      jest.useFakeTimers().setSystemTime(hoursBefore(26));
      prisma.scheduleBooking.findMany.mockResolvedValue([
        row({ fillReminder48SentAt: hoursBefore(47) }),
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      expect(await service.sendFillRiwayatReminders()).toBe(1);

      expect(mailerWithReminder.notifyStudentFillReminder).toHaveBeenCalledWith(
        expect.objectContaining({ stage: 'second' }),
      );
    });

    it('does not send the 27-hour reminder to a student who filled it after the first', async () => {
      jest.useFakeTimers().setSystemTime(hoursBefore(26));
      prisma.scheduleBooking.findMany.mockResolvedValue([
        row({ fillReminder48SentAt: hoursBefore(47) }),
      ]);
      prisma.thesisProgress.findUnique.mockResolvedValue({ id: 'progress-1' });

      expect(await service.sendFillRiwayatReminders()).toBe(0);

      expect(
        mailerWithReminder.notifyStudentFillReminder,
      ).not.toHaveBeenCalled();
      expect(prisma.scheduleBooking.update).not.toHaveBeenCalled();
    });

    it('sends nothing before 48 hours or from the deadline on', async () => {
      prisma.scheduleBooking.findMany.mockResolvedValue([row()]);
      prisma.thesisProgress.findUnique.mockResolvedValue(null);

      jest.useFakeTimers().setSystemTime(hoursBefore(50));
      expect(await service.sendFillRiwayatReminders()).toBe(0);
      jest.setSystemTime(hoursBefore(23));
      expect(await service.sendFillRiwayatReminders()).toBe(0);
    });

    it('respects the reminder preference of the student', async () => {
      jest.useFakeTimers().setSystemTime(hoursBefore(47));
      const quiet = row();
      quiet.thesisStudent.notifyReminderEnabled = false;
      prisma.scheduleBooking.findMany.mockResolvedValue([quiet]);

      expect(await service.sendFillRiwayatReminders()).toBe(0);
    });
  });
});
