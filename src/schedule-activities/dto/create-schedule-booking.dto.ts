import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreateScheduleBookingDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsString()
  @IsNotEmpty()
  thesisStudentId: string;
}
