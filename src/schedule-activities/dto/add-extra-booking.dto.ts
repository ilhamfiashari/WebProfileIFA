import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';

export class AddExtraBookingDto {
  // YYYY-MM-DD of the session the student is being added to.
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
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
