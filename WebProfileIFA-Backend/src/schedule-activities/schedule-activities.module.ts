import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { ScheduleActivitiesController } from './schedule-activities.controller';
import { ScheduleActivitiesService } from './schedule-activities.service';
import { ScheduleCalendarService } from './schedule-calendar.service';
import { SeminarScheduleImportService } from './seminar-schedule-import.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [ScheduleActivitiesController],
  providers: [
    ScheduleActivitiesService,
    SeminarScheduleImportService,
    ScheduleCalendarService,
  ],
})
export class ScheduleActivitiesModule {}
