import { IsIn } from 'class-validator';

export class RespondBookingInviteDto {
  @IsIn(['accept', 'decline'])
  action: 'accept' | 'decline';
}
