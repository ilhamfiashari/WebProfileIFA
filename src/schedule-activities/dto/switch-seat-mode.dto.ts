import { IsEmail, IsIn } from 'class-validator';
import { SEAT_MODES, type SeatMode } from '../hybrid';

export class SwitchSeatModeDto {
  // Overwritten with the verified caller by ServiceIdentityInterceptor.
  @IsEmail()
  email: string;

  // The seat the student moves to on a hybrid session.
  @IsIn(SEAT_MODES)
  seatMode: SeatMode;
}
