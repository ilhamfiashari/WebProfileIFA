import { IsEmail, Matches } from 'class-validator';

export class SelfBookScheduleDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsEmail()
  email: string;
}
