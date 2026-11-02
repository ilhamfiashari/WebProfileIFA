import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';

export class CreateScheduleBookingDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsString()
  @IsNotEmpty()
  thesisStudentId: string;

  // Hybrid sessions only (required there); any other session rejects it —
  // see addBooking() in schedule-activities.service.ts.
  @IsOptional()
  @IsIn(SEAT_MODES)
  seatMode?: SeatMode;
}
