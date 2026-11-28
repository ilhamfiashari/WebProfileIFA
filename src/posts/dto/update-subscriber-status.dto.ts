import { IsIn } from 'class-validator';

export class UpdateSubscriberStatusDto {
  @IsIn(['Active', 'Unsubscribed'])
  status: 'Active' | 'Unsubscribed';
}
