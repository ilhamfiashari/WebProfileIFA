import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';

export class SelfBookScheduleDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsEmail()
  email: string;

  // Capstone-only: NIMs of teammates to invite onto this same sitting. The
  // service silently ignores this for a non-Capstone caller rather than
  // rejecting the whole booking over it — see selfBook() in
  // schedule-activities.service.ts.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @Matches(/^\d+$/, { each: true, message: 'NIM harus berupa angka' })
  inviteNims?: string[];

  // Hybrid sessions only (required there): which seat the student takes.
  // Any other session rejects it — see addBooking() in
  // schedule-activities.service.ts.
  @IsOptional()
  @IsIn(SEAT_MODES)
  seatMode?: SeatMode;
}
