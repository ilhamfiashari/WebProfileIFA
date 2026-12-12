import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { normalizeXlsxBuffer } from '../common/xlsx-compat';
import { PrismaService } from '../prisma/prisma.service';
import {
  ScheduleActivitiesService,
  dateAtUtcMidnight,
  dateKey,
  isoDayOfWeek,
} from './schedule-activities.service';

export const SEMINAR_CATEGORY = 'Seminar TA';

const DAY_MS = 24 * 60 * 60 * 1000;

const MONTHS_ID = [
  'januari',
  'februari',
  'maret',
  'april',
  'mei',
  'juni',
  'juli',
  'agustus',
  'september',
  'oktober',
  'november',
  'desember',
];

const SUPERVISOR_COLUMNS = ['spv_1', 'spv_2'];
const EXAMINER_COLUMNS = ['examiner_1', 'examiner_2'];

export type SeminarImportSummary = {
  totalRows: number;
  matched: number;
  created: number;
  skipped: number;
  conflicts: string[];
  errors: string[];
};

type ParsedEntry = {
  rowNumber: number;
  date: Date;
  dateKey: string;
  startTime: string;
  endTime: string;
  title: string;
};

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if ('richText' in value) {
      return value.richText.map((part) => part.text).join('');
    }
    if ('text' in value) return String(value.text);
    if ('result' in value) {
      const result: unknown = value.result;
      if (
        typeof result === 'string' ||
        typeof result === 'number' ||
        typeof result === 'boolean'
      ) {
        return String(result);
      }
      if (result instanceof Date) return result.toISOString();
      return '';
    }
    return '';
  }
  return String(value).trim();
}

/** "Senin, 08 Juni 2026" -> UTC midnight of 2026-06-08. Also accepts a real
 * Excel date cell and plain ISO text, since spreadsheets store this column
 * either way depending on how it was typed. */
export function parseIndonesianDate(value: ExcelJS.CellValue): Date | null {
  if (value instanceof Date) return dateAtUtcMidnight(value);

  const raw = cellToString(value).trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return dateAtUtcMidnight(raw);

  // Drop the leading day name ("Senin, ") — it's redundant with the date
  // itself, and trusting it over the numbers would break on a typo.
  const withoutDayName = raw.includes(',')
    ? raw.slice(raw.indexOf(',') + 1)
    : raw;
  const match = withoutDayName
    .trim()
    .match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const monthIndex = MONTHS_ID.indexOf(match[2].toLowerCase());
  const year = Number(match[3]);
  if (monthIndex < 0 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, monthIndex, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== monthIndex)
    return null;
  return date;
}

/** Excel hands times back as a string, a fraction of a day, or a Date
 * anchored at the epoch date — normalise all three to "HH:MM". */
export function parseTimeOfDay(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date) {
    const hours = String(value.getUTCHours()).padStart(2, '0');
    const minutes = String(value.getUTCMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  if (typeof value === 'number') {
    if (value < 0 || value >= 1) return null;
    const totalMinutes = Math.round(value * 24 * 60);
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const minutes = String(totalMinutes % 60).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  const raw = cellToString(value).trim();
  const match = raw.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** A cell usually holds one initial ("IFA") but may list several; compare
 * on whole tokens so "IFA" never matches a longer code that contains it. */
function cellHasInitials(value: ExcelJS.CellValue, initials: string): boolean {
  return cellToString(value)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .includes(initials);
}

function overlaps(
  a: { start: string; end: string },
  b: { start: string; end: string },
) {
  return a.start < b.end && b.start < a.end;
}

// A 2 MB .xlsx is a zip: it can expand to millions of rows, so cap the rows.
const MAX_IMPORT_ROWS = 5000;

@Injectable()
export class SeminarScheduleImportService {
  private readonly logger = new Logger(SeminarScheduleImportService.name);

  constructor(
    private prisma: PrismaService,
    private scheduleActivities: ScheduleActivitiesService,
  ) {}

  async importFromExcel(
    buffer: Buffer,
    rawInitials: string,
  ): Promise<SeminarImportSummary> {
    const initials = rawInitials.trim().toUpperCase();
    if (!initials) {
      throw new BadRequestException('Inisial dosen wajib diisi.');
    }

    const workbook = new ExcelJS.Workbook();
    try {
      const normalized = await normalizeXlsxBuffer(buffer);
      await workbook.xlsx.load(normalized as never);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to parse uploaded seminar schedule: ${detail}`);
      throw new BadRequestException(
        `File Excel tidak valid atau rusak: ${detail}`,
      );
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException('File Excel tidak memiliki sheet data.');
    }

    const columnIndex = new Map<string, number>();
    worksheet.getRow(1).eachCell((cell, colNumber) => {
      const key = cellToString(cell.value).toLowerCase().trim();
      if (key) columnIndex.set(key, colNumber);
    });

    const dateCol = columnIndex.get('date');
    const startCol = columnIndex.get('start time');
    const endCol = columnIndex.get('end time');
    if (!dateCol || !startCol || !endCol) {
      throw new BadRequestException(
        'Kolom "Date", "Start Time", dan "End Time" wajib ada di baris pertama.',
      );
    }

    const supervisorCols = SUPERVISOR_COLUMNS.map((name) =>
      columnIndex.get(name),
    ).filter((col): col is number => col !== undefined);
    const examinerCols = EXAMINER_COLUMNS.map((name) =>
      columnIndex.get(name),
    ).filter((col): col is number => col !== undefined);
    if (supervisorCols.length === 0 && examinerCols.length === 0) {
      throw new BadRequestException(
        'Tidak ada kolom spv_1/spv_2/examiner_1/examiner_2 yang bisa dibaca.',
      );
    }

    const summary: SeminarImportSummary = {
      totalRows: 0,
      matched: 0,
      created: 0,
      skipped: 0,
      conflicts: [],
      errors: [],
    };
    const entries: ParsedEntry[] = [];

    if (worksheet.rowCount > MAX_IMPORT_ROWS + 1) {
      throw new BadRequestException(
        `File terlalu besar: maksimal ${MAX_IMPORT_ROWS} baris data.`,
      );
    }
    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);
      if (row.cellCount === 0) continue;

      const hasAnyValue = [dateCol, startCol, endCol].some((col) =>
        cellToString(row.getCell(col).value),
      );
      if (!hasAnyValue) continue;
      summary.totalRows += 1;

      const isSupervisor = supervisorCols.some((col) =>
        cellHasInitials(row.getCell(col).value, initials),
      );
      const isExaminer = examinerCols.some((col) =>
        cellHasInitials(row.getCell(col).value, initials),
      );
      // Every other row belongs to a different lecturer — not an error,
      // just not ours.
      if (!isSupervisor && !isExaminer) continue;
      summary.matched += 1;

      const date = parseIndonesianDate(row.getCell(dateCol).value);
      if (!date) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${rowNumber}: tanggal "${cellToString(row.getCell(dateCol).value)}" tidak dikenali.`,
        );
        continue;
      }

      const startTime = parseTimeOfDay(row.getCell(startCol).value);
      const endTime = parseTimeOfDay(row.getCell(endCol).value);
      if (!startTime || !endTime) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${rowNumber}: jam mulai/selesai tidak dikenali.`,
        );
        continue;
      }
      if (startTime >= endTime) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${rowNumber}: jam selesai (${endTime}) harus setelah jam mulai (${startTime}).`,
        );
        continue;
      }

      const role =
        isSupervisor && isExaminer
          ? 'Pembimbing & Penguji'
          : isSupervisor
            ? 'Pembimbing'
            : 'Penguji';

      entries.push({
        rowNumber,
        date,
        dateKey: dateKey(date),
        startTime,
        endTime,
        title: `${SEMINAR_CATEGORY} (${role})`,
      });
    }

    if (entries.length === 0) {
      return summary;
    }

    summary.conflicts = await this.findConflicts(entries, initials);
    await this.createEntries(entries, summary);
    return summary;
  }

  /** Overlaps within the uploaded file itself plus overlaps against what is
   * already on the calendar for those dates. An exact duplicate of an
   * already-imported slot is a re-upload, not a clash, so it is excluded
   * here and reported as "skipped" by createEntries() instead. */
  private async findConflicts(
    entries: ParsedEntry[],
    initials: string,
  ): Promise<string[]> {
    const conflicts: string[] = [];

    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const a = entries[i];
        const b = entries[j];
        if (a.dateKey !== b.dateKey) continue;
        if (
          !overlaps(
            { start: a.startTime, end: a.endTime },
            { start: b.startTime, end: b.endTime },
          )
        ) {
          continue;
        }
        conflicts.push(
          `${a.dateKey}: baris ${a.rowNumber} (${a.startTime}-${a.endTime}) bentrok dengan baris ${b.rowNumber} (${b.startTime}-${b.endTime}) — ${initials} tercatat di dua sidang sekaligus.`,
        );
      }
    }

    const sortedKeys = entries.map((entry) => entry.dateKey).sort();
    const from = sortedKeys[0];
    const to = dateKey(
      new Date(
        dateAtUtcMidnight(sortedKeys[sortedKeys.length - 1]).getTime() + DAY_MS,
      ),
    );
    const existing = await this.scheduleActivities.findPublishedOccurrences(
      from,
      to,
    );

    for (const entry of entries) {
      for (const event of existing) {
        if (event.start.slice(0, 10) !== entry.dateKey) continue;
        const eventStart = event.start.slice(11, 16);
        const eventEnd = event.end.slice(11, 16);
        const isSameSlot =
          event.category === SEMINAR_CATEGORY &&
          eventStart === entry.startTime &&
          eventEnd === entry.endTime;
        if (isSameSlot) continue; // re-upload of a row already imported
        if (
          !overlaps(
            { start: entry.startTime, end: entry.endTime },
            { start: eventStart, end: eventEnd },
          )
        ) {
          continue;
        }
        conflicts.push(
          `${entry.dateKey}: baris ${entry.rowNumber} (${entry.startTime}-${entry.endTime}) bentrok dengan "${event.title}"${
            event.category ? ` [${event.category}]` : ''
          } ${eventStart}-${eventEnd}.`,
        );
      }
    }

    return conflicts;
  }

  private async createEntries(
    entries: ParsedEntry[],
    summary: SeminarImportSummary,
  ) {
    for (const entry of entries) {
      const duplicate = await this.prisma.scheduleActivity.findFirst({
        where: {
          category: SEMINAR_CATEGORY,
          startDate: entry.date,
          startTime: entry.startTime,
          endTime: entry.endTime,
        },
      });
      if (duplicate) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${entry.rowNumber}: jadwal ${entry.dateKey} ${entry.startTime}-${entry.endTime} sudah pernah diimpor, dilewati.`,
        );
        continue;
      }

      await this.prisma.scheduleActivity.create({
        data: {
          title: entry.title,
          category: SEMINAR_CATEGORY,
          dayOfWeek: isoDayOfWeek(entry.date),
          startTime: entry.startTime,
          endTime: entry.endTime,
          startDate: entry.date,
          // A defense happens once — one occurrence, on its own date.
          recurrenceWeeks: 1,
          published: true,
          // Quota is a Bimbingan-only concept — the admin assigns their
          // own supervised student to this slot directly via the booking
          // roster instead of a capped, student-initiated registration.
        },
      });
      summary.created += 1;
    }
  }
}
