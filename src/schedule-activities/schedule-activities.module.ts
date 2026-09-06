import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { ScheduleActivitiesController } from './schedule-activities.controller';
import { ScheduleActivitiesService } from './schedule-activities.service';
import { SeminarScheduleImportService } from './seminar-schedule-import.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [ScheduleActivitiesController],
  providers: [ScheduleActivitiesService, SeminarScheduleImportService],
})
export class ScheduleActivitiesModule {}
