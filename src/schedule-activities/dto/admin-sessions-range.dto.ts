import { IsString } from 'class-validator';
import { IsCalendarDate } from './is-calendar-date';

/** [from, to) window of Bimbingan sessions for the admin "add a student to a
 * session" picker. The service caps its length. */
export class AdminSessionsRangeDto {
  @IsString()
  @IsCalendarDate()
  from: string;

  @IsString()
  @IsCalendarDate()
  to: string;
}
