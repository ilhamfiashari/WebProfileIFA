import { PartialType } from '@nestjs/mapped-types';
import { CreateScheduleActivityDto } from './create-schedule-activity.dto';

export class UpdateScheduleActivityDto extends PartialType(
  CreateScheduleActivityDto,
) {}
