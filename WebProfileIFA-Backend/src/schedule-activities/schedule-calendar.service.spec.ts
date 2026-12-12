import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { ScheduleCalendarService } from './schedule-calendar.service';

// Real SQLite + real migrations, same setup as the other integration specs.
describe('ScheduleCalendarService.exportAdminCalendar', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let service: ScheduleCalendarService;

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'schedule-calendar-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    for (const table of [
      'scheduleBooking',
      'scheduleException',
      'scheduleActivity',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    service = new ScheduleCalendarService(prisma as unknown as PrismaService);
  });

  // 2026-11-02 is a Monday (dayOfWeek 1).
  const activity = (data: Record<string, unknown> = {}) =>
    prisma.scheduleActivity.create({
      data: {
        title: 'Pemrograman Web',
        category: 'Perkuliahan',
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '09:40',
        startDate: new Date('2026-11-02'),
        recurrenceWeeks: 3,
        ...data,
      } as never,
    });

  const events = (ics: string) => ics.split('BEGIN:VEVENT\r\n').slice(1);
  const unfold = (ics: string) => ics.replace(/\r\n /g, '');

  it('weekly activity with 3 weeks gives 3 VEVENTs at correct UTC times (08:00 WIB is 01:00Z)', async () => {
    const a = await activity();
    const ics = await service.exportAdminCalendar();
    expect(events(ics)).toHaveLength(3);
    expect(ics).toContain('DTSTART:20261102T010000Z\r\n');
    expect(ics).toContain('DTEND:20261102T024000Z\r\n');
    expect(ics).toContain('DTSTART:20261109T010000Z\r\n');
    expect(ics).toContain('DTSTART:20261116T010000Z\r\n');
    expect(ics).toContain(`UID:${a.id}-20261102@ilhamfirmanashari.my.id\r\n`);
    expect(ics).toContain('TRIGGER:-PT30M\r\n');
    expect(ics).toContain('X-WR-CALNAME:Jadwal Ilham Firman Ashari\r\n');
  });

  it('crosses the UTC date boundary for an early WIB start (06:30 WIB is 23:30Z the day before)', async () => {
    await activity({
      startTime: '06:30',
      endTime: '07:30',
      recurrenceWeeks: 1,
    });
    const ics = await service.exportAdminCalendar();
    expect(ics).toContain('DTSTART:20261101T233000Z\r\n');
    expect(ics).toContain('DTEND:20261102T003000Z\r\n');
  });

  it('skips a cancelled exception', async () => {
    const a = await activity();
    await prisma.scheduleException.create({
      data: {
        scheduleActivityId: a.id,
        date: new Date('2026-11-09'),
        cancelled: true,
      },
    });
    const ics = await service.exportAdminCalendar();
    expect(events(ics)).toHaveLength(2);
    expect(ics).not.toContain('DTSTART:20261109');
  });

  it('applies an override exception (time, location, title)', async () => {
    const a = await activity({ location: 'Ruang A' });
    await prisma.scheduleException.create({
      data: {
        scheduleActivityId: a.id,
        date: new Date('2026-11-09'),
        cancelled: false,
        title: 'Ujian Tengah',
        startTime: '10:00',
        endTime: '12:00',
        location: 'Aula',
      },
    });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain('DTSTART:20261109T030000Z\r\n');
    expect(ics).toContain('DTEND:20261109T050000Z\r\n');
    expect(ics).toContain('SUMMARY:Ujian Tengah\r\n');
    expect(ics).toContain('LOCATION:Aula\r\n');
    // The other weeks keep the activity values.
    expect(ics).toContain('LOCATION:Ruang A\r\n');
    expect(ics).toContain('DTSTART:20261102T010000Z\r\n');
  });

  it('excludes unpublished activities', async () => {
    await activity({ published: false });
    const ics = await service.exportAdminCalendar();
    expect(events(ics)).toHaveLength(0);
    expect(ics).toContain('BEGIN:VCALENDAR');
  });

  it('adds the class name to the summary and the category to the description', async () => {
    await activity({ className: 'RA', recurrenceWeeks: 1 });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain('SUMMARY:Pemrograman Web — RA\r\n');
    expect(ics).toContain('DESCRIPTION:Perkuliahan\r\n');
  });

  it('lists booked students (NIM – name) for Bimbingan, minus cancelled bookings', async () => {
    const a = await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'sync_luring',
      location: 'Ruang Dosen',
      quota: 5,
      recurrenceWeeks: 2,
    });
    const budi = await prisma.thesisStudent.create({
      data: { nim: '121450001', name: 'Budi' },
    });
    const siti = await prisma.thesisStudent.create({
      data: { nim: '121450002', name: 'Siti' },
    });
    const gone = await prisma.thesisStudent.create({
      data: { nim: '121450003', name: 'Gone' },
    });
    await prisma.scheduleBooking.createMany({
      data: [
        {
          scheduleActivityId: a.id,
          date: new Date('2026-11-02'),
          thesisStudentId: budi.id,
        },
        {
          scheduleActivityId: a.id,
          date: new Date('2026-11-02'),
          thesisStudentId: siti.id,
        },
        {
          scheduleActivityId: a.id,
          date: new Date('2026-11-02'),
          thesisStudentId: gone.id,
          noShowAt: new Date(),
          cancelledAt: new Date(),
        },
        {
          scheduleActivityId: a.id,
          date: new Date('2026-11-09'),
          thesisStudentId: gone.id,
        },
      ],
    });
    const ics = unfold(await service.exportAdminCalendar());
    const [first, second] = events(ics);
    expect(first).toContain(
      'DESCRIPTION:Bimbingan\\nMode: Sync Luring\\n121450001 – Budi\\n121450002 – Siti\r\n',
    );
    expect(first).not.toContain('Gone');
    expect(second).toContain('121450003 – Gone');
  });

  it('describes a hybrid session with both quotas and students under Sync Luring / Async headings', async () => {
    const a = await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      quota: 6,
      asyncQuota: 4,
      recurrenceWeeks: 2,
    });
    const names = ['Budi', 'Siti', 'Rani', 'Gone'];
    const students = [];
    for (const [i, name] of names.entries()) {
      students.push(
        await prisma.thesisStudent.create({
          data: { nim: `12145000${i + 1}`, name },
        }),
      );
    }
    const [budi, siti, rani, gone] = students;
    const day = new Date('2026-11-02');
    await prisma.scheduleBooking.createMany({
      data: [
        {
          scheduleActivityId: a.id,
          date: day,
          thesisStudentId: budi.id,
          seatMode: 'sync_luring',
        },
        {
          scheduleActivityId: a.id,
          date: day,
          thesisStudentId: siti.id,
          seatMode: 'async',
        },
        {
          scheduleActivityId: a.id,
          date: day,
          thesisStudentId: rani.id,
          seatMode: 'async',
        },
        {
          scheduleActivityId: a.id,
          date: day,
          thesisStudentId: gone.id,
          seatMode: 'async',
          cancelledAt: new Date(),
        },
      ],
    });
    const ics = unfold(await service.exportAdminCalendar());
    const [first, second] = events(ics);
    expect(first).toContain(
      'DESCRIPTION:Bimbingan\\nMode: Hybrid (Sync Luring + Async)' +
        '\\nKuota: Sync Luring 6 · Async 4' +
        '\\nSync Luring:\\n121450001 – Budi' +
        '\\nAsync:\\n121450002 – Siti\\n121450003 – Rani\r\n',
    );
    expect(first).not.toContain('Gone');
    expect(first).toContain('SUMMARY:Bimbingan (Hybrid)\r\n');
    expect(second).toContain('SUMMARY:Bimbingan (Hybrid)\r\n');
    // The second date has no bookings: just the quota line, no empty headings.
    expect(second).toContain('\\nKuota: Sync Luring 6 · Async 4\r\n');
    expect(second).not.toContain('Sync Luring:');
    expect(second).not.toContain('Async:');
  });

  it('omits the heading of a hybrid group that has no students', async () => {
    const a = await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      quota: 6,
      asyncQuota: 4,
      recurrenceWeeks: 1,
    });
    const budi = await prisma.thesisStudent.create({
      data: { nim: '121450001', name: 'Budi' },
    });
    await prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: a.id,
        date: new Date('2026-11-02'),
        thesisStudentId: budi.id,
        seatMode: 'sync_luring',
      },
    });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain('\\nSync Luring:\\n121450001 – Budi\r\n');
    expect(ics).not.toContain('Async:');
  });

  it("a hybrid session with a per-date quota override shows that date's quotas", async () => {
    const a = await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      quota: 6,
      asyncQuota: null,
      recurrenceWeeks: 1,
    });
    await prisma.scheduleException.create({
      data: {
        scheduleActivityId: a.id,
        date: new Date('2026-11-02'),
        cancelled: false,
        asyncQuota: 2,
      },
    });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain('Kuota: Sync Luring 6 · Async 2');
  });

  it('a hybrid session with no quota set yet shows a dash', async () => {
    await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'hybrid',
      recurrenceWeeks: 1,
    });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain('Kuota: Sync Luring - · Async -');
  });

  it('a non-hybrid Bimbingan keeps its flat student list with no quota line or headings', async () => {
    const a = await activity({
      title: 'Bimbingan',
      category: 'Bimbingan',
      bimbinganMode: 'async',
      quota: 5,
      asyncQuota: 3,
      recurrenceWeeks: 1,
    });
    const budi = await prisma.thesisStudent.create({
      data: { nim: '121450001', name: 'Budi' },
    });
    await prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: a.id,
        date: new Date('2026-11-02'),
        thesisStudentId: budi.id,
        seatMode: 'async',
      },
    });
    const ics = unfold(await service.exportAdminCalendar());
    expect(ics).toContain(
      'DESCRIPTION:Bimbingan\\nMode: Asynchronous\\n121450001 – Budi\r\n',
    );
    expect(ics).toContain('SUMMARY:Bimbingan\r\n');
    expect(ics).not.toContain('(Hybrid)');
  });

  it('a title containing CRLF + BEGIN:VEVENT cannot create a second event', async () => {
    await activity({
      title: 'Evil\r\nBEGIN:VEVENT\r\nSUMMARY:pwned',
      location: 'x\r\nEND:VCALENDAR',
      recurrenceWeeks: 1,
    });
    const ics = await service.exportAdminCalendar();
    expect(ics.match(/^BEGIN:VEVENT\r$/gm) ?? []).toHaveLength(1);
    expect(ics.split('\r\n').filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(
      1,
    );
    expect(ics.split('\r\n').filter((l) => l === 'END:VCALENDAR')).toHaveLength(
      1,
    );
    expect(events(ics)).toHaveLength(1);
    expect(unfold(ics)).toContain(
      'SUMMARY:Evil\\nBEGIN:VEVENT\\nSUMMARY:pwned',
    );
  });

  it('stops at 5000 occurrences and logs a warning', async () => {
    const warn = jest
      .spyOn(
        (service as unknown as { logger: { warn: () => void } }).logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    // 2 activities x 3 weeks, with the cap lowered, exercises the same path
    // without inserting thousands of rows.
    (service as unknown as { maxOccurrences: number }).maxOccurrences = 4;
    await activity();
    await activity({ title: 'Lain' });
    const ics = await service.exportAdminCalendar();
    expect(events(ics)).toHaveLength(4);
    expect(warn).toHaveBeenCalled();
  });
});
