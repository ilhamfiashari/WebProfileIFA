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
export const BIMBINGAN_MODES = ['async', 'sync_luring', 'sync_daring'] as const;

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

  @IsOptional()
  @IsInt()
  @Min(0)
  quota?: number;

  @IsOptional()
  @IsIn(BIMBINGAN_MODES)
  bimbinganMode?: string;
}
