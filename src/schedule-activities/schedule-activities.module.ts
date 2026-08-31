import { Module } from '@nestjs/common';
import { ScheduleActivitiesController } from './schedule-activities.controller';
import { ScheduleActivitiesService } from './schedule-activities.service';

@Module({
  controllers: [ScheduleActivitiesController],
  providers: [ScheduleActivitiesService],
})
export class ScheduleActivitiesModule {}
