import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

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
}
