import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelScheduleBookingDto {
  // Shown to the student on their schedule next to the cancelled session.
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
