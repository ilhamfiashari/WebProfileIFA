import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { SCHEDULE_CATEGORIES } from './create-schedule-activity.dto';

export class CreateScheduleExceptionDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsIn(SCHEDULE_CATEGORIES)
  category?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  className?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  quota?: number;

  // Per-date Async quota override for a hybrid session.
  @IsOptional()
  @IsInt()
  @Min(0)
  asyncQuota?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  fillDeadlineHours?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(167)
  fillReminderHours?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(167, { each: true })
  sessionReminderHours?: number[] | null;
}
