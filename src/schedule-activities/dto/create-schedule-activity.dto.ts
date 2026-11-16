import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const SCHEDULE_CATEGORIES = [
  'Perkuliahan',
  'Praktikum',
  'Rapat',
  'Bimbingan',
  'Seminar TA',
  'Lainnya',
] as const;

// Only meaningful when category is "Bimbingan":
// - "async": handled directly through the system, no room/link needed.
// - "sync_luring": in person — `location` holds the room.
// - "sync_daring": live online — `location` holds the Google Meet link.
// - "hybrid": each student picks a Sync Luring or an Async seat; `quota` is the
//   Sync Luring quota and `asyncQuota` the Async one.
export const BIMBINGAN_MODES = [
  'async',
  'sync_luring',
  'sync_daring',
  'hybrid',
] as const;

export class CreateScheduleActivityDto {
  @IsString()
  @MaxLength(200)
  title: string;

  @IsIn(SCHEDULE_CATEGORIES)
  category: string;

  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek: number;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  className?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsDateString()
  startDate: string;

  @IsInt()
  @Min(1)
  @Max(52)
  recurrenceWeeks: number;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  // `null` clears the quota (slot not open yet); IsOptional lets null and
  // undefined through, anything else must be a non-negative integer.
  @IsOptional()
  @IsInt()
  @Min(0)
  quota?: number | null;

  // Async seats of a hybrid session. The service forces it to null for any
  // other mode.
  @IsOptional()
  @IsInt()
  @Min(0)
  asyncQuota?: number | null;

  @IsOptional()
  @IsIn(BIMBINGAN_MODES)
  bimbinganMode?: string;

  // How many hours before the session starts students must submit their
  // riwayat/report ("batas kumpul laporan H-X jam"). Defaults to 24.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  fillDeadlineHours?: number;

  // Optional custom reminder hours before the session starts ("kirim reminder
  // H-Y jam"). Null clears it so the automatic schedule applies.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(336)
  fillReminderHours?: number | null;
}
