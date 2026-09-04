import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { ScheduleRangeDto } from './dto/schedule-range.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';
import { ScheduleActivitiesService } from './schedule-activities.service';

@Controller('schedule-activities')
export class ScheduleActivitiesController {
  constructor(private readonly service: ScheduleActivitiesService) {}

  @Get()
  findPublishedOccurrences(@Query() range: ScheduleRangeDto) {
    return this.service.findPublishedOccurrences(range.from, range.to);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/all')
  findAll() {
    return this.service.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:id')
  findOneAny(@Param('id') id: string) {
    return this.service.findOneAny(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateScheduleActivityDto) {
    return this.service.create(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateScheduleActivityDto) {
    return this.service.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/exceptions')
  addException(@Param('id') id: string, @Body() dto: CreateScheduleExceptionDto) {
    return this.service.addException(id, dto.date);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/exceptions/:date')
  removeException(@Param('id') id: string, @Param('date') date: string) {
    return this.service.removeException(id, date);
  }
}
