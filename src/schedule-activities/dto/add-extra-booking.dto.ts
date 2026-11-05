import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';
import { IsCalendarDate } from './is-calendar-date';

export class AddExtraBookingDto {
  // YYYY-MM-DD of the session the student is being added to: today, a past
  // date (recording an attendance after the fact) or a future one.
  @IsString()
  @IsCalendarDate()
  date: string;

  @IsString()
  @MaxLength(30)
  nim: string;

  // Hybrid sessions only (defaults to sync_luring there); any other session
  // rejects it.
  @IsOptional()
  @IsIn(SEAT_MODES)
  seatMode?: SeatMode;
}
