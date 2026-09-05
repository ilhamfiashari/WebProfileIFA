import { BadRequestException } from '@nestjs/common';
import { ScheduleActivitiesService } from './schedule-activities.service';

describe('ScheduleActivitiesService', () => {
  const prisma = {
    scheduleActivity: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    scheduleBooking: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    thesisStudent: {
      findUnique: jest.fn(),
    },
    thesisProgress: {
      findUnique: jest.fn(),
    },
  };
  const service = new ScheduleActivitiesService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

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
    const overridden = events.find((event) => event.start.startsWith('2026-09-07'));
    expect(overridden).toMatchObject({
      title: 'Bimbingan Mahasiswa (Ruang Ganti)',
      category: 'Bimbingan',
      location: 'GK2 101',
      start: '2026-09-07T14:00:00+07:00',
      end: '2026-09-07T15:00:00+07:00',
    });
    const untouched = events.find((event) => event.start.startsWith('2026-09-14'));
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
          { date: new Date('2026-09-14T00:00:00.000Z'), cancelled: false, quota: 1 },
        ],
        bookings: [
          { date: new Date('2026-09-07T00:00:00.000Z') },
          { date: new Date('2026-09-07T00:00:00.000Z') },
          { date: new Date('2026-09-14T00:00:00.000Z') },
        ],
      },
    ]);

    const events = await service.findPublishedOccurrences('2026-08-01', '2027-01-01');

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
      exceptions: [{ date: new Date('2026-09-07T00:00:00.000Z'), cancelled: true }],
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
      quota: 2,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook('schedule-bimbingan-senin', '2026-09-07', ' Siswa@Example.com ');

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
      service.selfBook('schedule-bimbingan-senin', '2026-09-07', 'unknown@example.com'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects self-booking for a date in the past', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    await expect(
      service.selfBook('schedule-bimbingan-senin', yesterday, 'siswa@example.com'),
    ).rejects.toThrow('sudah lewat');
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
  });

  it('rejects self-booking more than 7 days ahead', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const tooFar = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    await expect(
      service.selfBook('schedule-bimbingan-senin', tooFar, 'siswa@example.com'),
    ).rejects.toThrow('7 hari ke depan');
    expect(prisma.scheduleActivity.findUnique).not.toHaveBeenCalled();
  });

  it('accepts self-booking exactly 7 days ahead', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    const boundary = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: null,
      exceptions: [],
      bookings: [],
    });
    prisma.scheduleBooking.create.mockResolvedValue({ id: 'booking-9' });

    await service.selfBook('schedule-bimbingan-senin', boundary, 'siswa@example.com');

    expect(prisma.scheduleBooking.create).toHaveBeenCalled();
  });

  it('rejects self-booking once the effective quota is full', async () => {
    prisma.thesisStudent.findUnique.mockResolvedValue({ id: 'student-9' });
    prisma.scheduleActivity.findUnique.mockResolvedValue({
      id: 'schedule-bimbingan-senin',
      quota: 1,
      exceptions: [],
      bookings: [{ date: new Date('2026-09-07T00:00:00.000Z') }],
    });

    await expect(
      service.selfBook('schedule-bimbingan-senin', '2026-09-07', 'siswa@example.com'),
    ).rejects.toThrow('Kuota sudah penuh');
    expect(prisma.scheduleBooking.create).not.toHaveBeenCalled();
  });

  it('rejects a schedule whose end time is not after its start time', async () => {
    expect(() =>
      service.create({
        title: 'Invalid activity',
        category: 'Lainnya',
        dayOfWeek: 1,
        startTime: '12:00',
        endTime: '10:00',
        startDate: '2026-08-31',
        recurrenceWeeks: 16,
      }),
    ).toThrow(BadRequestException);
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

      expect(prisma.scheduleBooking.delete).toHaveBeenCalledWith({ where: { id: 'booking-1' } });
    });
  });
});
