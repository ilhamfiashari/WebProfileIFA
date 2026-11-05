import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';
import { IsCalendarDate } from './is-calendar-date';

export const MANUAL_SESSION_MODES = [
  'sync_luring',
  'sync_daring',
  'async',
  'hybrid',
] as const;
export const MANUAL_SESSION_MAX_STUDENTS = 20;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "Catat bimbingan manual": a one-off session on any date (past, today or
 * future) with one or more students added as extra seats. Everything that
 * decides deadlines is computed by the server. */
export class CreateManualSessionDto {
  @IsString()
  @IsCalendarDate()
  date: string;

  @IsString()
  @Matches(TIME, { message: 'Jam mulai tidak valid (format HH:MM).' })
  startTime: string;

  @IsString()
  @Matches(TIME, { message: 'Jam selesai tidak valid (format HH:MM).' })
  endTime: string;

  @IsIn(MANUAL_SESSION_MODES)
  bimbinganMode: (typeof MANUAL_SESSION_MODES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Pilih minimal satu mahasiswa.' })
  @ArrayMaxSize(MANUAL_SESSION_MAX_STUDENTS, {
    message: `Maksimal ${MANUAL_SESSION_MAX_STUDENTS} mahasiswa per sesi manual.`,
  })
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  nims: string[];

  // Hybrid only: the seat mode every added student gets (default Sync Luring).
  @IsOptional()
  @IsIn(SEAT_MODES)
  seatMode?: SeatMode;
}
