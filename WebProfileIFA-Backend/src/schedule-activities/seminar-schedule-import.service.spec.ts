import ExcelJS from 'exceljs';
import {
  SeminarScheduleImportService,
  parseIndonesianDate,
  parseTimeOfDay,
} from './seminar-schedule-import.service';

const HEADERS = [
  'Date',
  'Start Time',
  'End Time',
  'spv_1',
  'spv_2',
  'examiner_1',
  'examiner_2',
];

async function workbookBuffer(
  rows: (string | number | null)[][],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Jadwal');
  sheet.addRow(HEADERS);
  for (const row of rows) sheet.addRow(row);
  return (await workbook.xlsx.writeBuffer()) as Buffer;
}

describe('parseIndonesianDate', () => {
  it('parses the "Senin, 08 Juni 2026" format', () => {
    expect(parseIndonesianDate('Senin, 08 Juni 2026')?.toISOString()).toBe(
      '2026-06-08T00:00:00.000Z',
    );
  });

  it('parses without the day-name prefix', () => {
    expect(parseIndonesianDate('9 Juni 2026')?.toISOString()).toBe(
      '2026-06-09T00:00:00.000Z',
    );
  });

  it('accepts a real date cell and ISO text', () => {
    expect(
      parseIndonesianDate(new Date('2026-06-08T10:00:00.000Z'))?.toISOString(),
    ).toBe('2026-06-08T00:00:00.000Z');
    expect(parseIndonesianDate('2026-06-08')?.toISOString()).toBe(
      '2026-06-08T00:00:00.000Z',
    );
  });

  it('rejects an unknown month or malformed text', () => {
    expect(parseIndonesianDate('08 Junie 2026')).toBeNull();
    expect(parseIndonesianDate('minggu depan')).toBeNull();
    expect(parseIndonesianDate('')).toBeNull();
  });

  it('rejects a day that does not exist in that month', () => {
    expect(parseIndonesianDate('31 Juni 2026')).toBeNull();
  });
});

describe('parseTimeOfDay', () => {
  it('normalises strings, fractions and date cells', () => {
    expect(parseTimeOfDay('08:00')).toBe('08:00');
    expect(parseTimeOfDay('8:30')).toBe('08:30');
    expect(parseTimeOfDay('09.15')).toBe('09:15');
    expect(parseTimeOfDay(0.5)).toBe('12:00');
    expect(parseTimeOfDay(new Date('1899-12-31T14:30:00.000Z'))).toBe('14:30');
  });

  it('rejects nonsense', () => {
    expect(parseTimeOfDay('25:00')).toBeNull();
    expect(parseTimeOfDay('pagi')).toBeNull();
    expect(parseTimeOfDay(null)).toBeNull();
  });
});

describe('SeminarScheduleImportService', () => {
  const prisma = {
    scheduleActivity: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  const scheduleActivities = {
    findPublishedOccurrences: jest.fn(),
  };
  const service = new SeminarScheduleImportService(
    prisma as never,
    scheduleActivities as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.scheduleActivity.findFirst.mockResolvedValue(null);
    prisma.scheduleActivity.create.mockResolvedValue({ id: 'created' });
    scheduleActivities.findPublishedOccurrences.mockResolvedValue([]);
  });

  it('imports only the rows containing the given initials', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '08:00', '09:00', 'AZR', null, 'EDN', 'IWW'],
      ['Senin, 08 Juni 2026', '10:30', '12:00', 'RDB', 'IFA', 'RIK', 'HBF'],
      ['Senin, 08 Juni 2026', '13:00', '14:00', 'IFA', null, 'EDN', 'AIC'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.totalRows).toBe(3);
    expect(summary.matched).toBe(2);
    expect(summary.created).toBe(2);
    expect(prisma.scheduleActivity.create).toHaveBeenCalledTimes(2);
  });

  it('labels the role from the column the initials appear in', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '10:30', '12:00', 'RDB', 'IFA', 'RIK', 'HBF'],
      ['Selasa, 09 Juni 2026', '09:30', '11:30', 'HBF', 'LIA', 'AIC', 'IFA'],
    ]);

    await service.importFromExcel(buffer, 'IFA');

    const titles = prisma.scheduleActivity.create.mock.calls.map(
      (call) => call[0].data.title,
    );
    expect(titles).toEqual(['Seminar TA (Pembimbing)', 'Seminar TA (Penguji)']);
  });

  it('stores each defense as a single occurrence on its own date', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '13:00', '14:00', 'IFA', null, 'EDN', 'AIC'],
    ]);

    await service.importFromExcel(buffer, 'IFA');

    expect(prisma.scheduleActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        category: 'Seminar TA',
        dayOfWeek: 1, // 2026-06-08 is a Monday
        startTime: '13:00',
        endTime: '14:00',
        startDate: new Date('2026-06-08T00:00:00.000Z'),
        recurrenceWeeks: 1,
        published: true,
      }),
    });
  });

  it('does not set a quota on the imported slot — the admin assigns their student via the roster instead', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '13:00', '14:00', 'IFA', null, 'EDN', 'AIC'],
    ]);

    await service.importFromExcel(buffer, 'IFA');

    const created = prisma.scheduleActivity.create.mock.calls[0][0];
    expect(created.data.quota).toBeUndefined();
  });

  it('matches initials case-insensitively but never inside a longer code', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '08:00', '09:00', 'ifa', null, 'EDN', 'IWW'],
      ['Senin, 08 Juni 2026', '09:00', '10:00', 'IFAX', null, 'EDN', 'IWW'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.matched).toBe(1);
    expect(summary.created).toBe(1);
  });

  it('flags two overlapping slots inside the same file', async () => {
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '09:00', '10:30', 'IFA', null, 'EDN', 'IWW'],
      ['Senin, 08 Juni 2026', '10:00', '11:00', 'RDB', null, 'IFA', 'HBF'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.conflicts).toHaveLength(1);
    expect(summary.conflicts[0]).toContain('2026-06-08');
    expect(summary.conflicts[0]).toContain('dua sidang sekaligus');
  });

  it('flags a clash with an existing Bimbingan slot on the calendar', async () => {
    scheduleActivities.findPublishedOccurrences.mockResolvedValue([
      {
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        start: '2026-06-08T13:00:00+07:00',
        end: '2026-06-08T15:00:00+07:00',
      },
    ]);
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '14:00', '15:30', 'IFA', null, 'EDN', 'AIC'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.conflicts).toHaveLength(1);
    expect(summary.conflicts[0]).toContain('Bimbingan Mahasiswa');
    expect(summary.created).toBe(1); // still imported — the admin decides what to do
  });

  it('does not flag a back-to-back slot as a clash', async () => {
    scheduleActivities.findPublishedOccurrences.mockResolvedValue([
      {
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        start: '2026-06-08T13:00:00+07:00',
        end: '2026-06-08T14:00:00+07:00',
      },
    ]);
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '14:00', '15:30', 'IFA', null, 'EDN', 'AIC'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.conflicts).toHaveLength(0);
  });

  it('skips a row that was already imported instead of duplicating it', async () => {
    prisma.scheduleActivity.findFirst.mockResolvedValue({ id: 'existing' });
    scheduleActivities.findPublishedOccurrences.mockResolvedValue([
      {
        title: 'Seminar TA (Pembimbing)',
        category: 'Seminar TA',
        start: '2026-06-08T13:00:00+07:00',
        end: '2026-06-08T14:00:00+07:00',
      },
    ]);
    const buffer = await workbookBuffer([
      ['Senin, 08 Juni 2026', '13:00', '14:00', 'IFA', null, 'EDN', 'AIC'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.created).toBe(0);
    expect(summary.skipped).toBe(1);
    // the identical existing row is a re-upload, not a scheduling clash
    expect(summary.conflicts).toHaveLength(0);
    expect(prisma.scheduleActivity.create).not.toHaveBeenCalled();
  });

  it('reports unparseable rows without aborting the whole import', async () => {
    const buffer = await workbookBuffer([
      ['besok pagi', '08:00', '09:00', 'IFA', null, 'EDN', 'IWW'],
      ['Senin, 08 Juni 2026', '13:00', '14:00', 'IFA', null, 'EDN', 'AIC'],
    ]);

    const summary = await service.importFromExcel(buffer, 'IFA');

    expect(summary.skipped).toBe(1);
    expect(summary.errors[0]).toContain('tidak dikenali');
    expect(summary.created).toBe(1);
  });

  it('rejects a file without the required columns', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Jadwal');
    sheet.addRow(['Tanggal', 'Jam']);
    const buffer = (await workbook.xlsx.writeBuffer()) as Buffer;

    await expect(service.importFromExcel(buffer, 'IFA')).rejects.toThrow(
      'wajib ada',
    );
  });
});
