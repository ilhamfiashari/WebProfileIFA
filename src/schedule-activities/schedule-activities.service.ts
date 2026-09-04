import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ScheduleActivity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

type ScheduleOccurrence = {
  id: string;
  activityId: string;
  title: string;
  category: string;
  className: string | null;
  location: string | null;
  start: string;
  end: string;
  allDay: false;
};

function dateAtUtcMidnight(value: string | Date) {
  const dateKey =
    typeof value === 'string'
      ? value.slice(0, 10)
      : value.toISOString().slice(0, 10);
  return new Date(`${dateKey}T00:00:00.000Z`);
}

function isoDayOfWeek(date: Date) {
  return date.getUTCDay() === 0 ? 7 : date.getUTCDay();
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class ScheduleActivitiesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.scheduleActivity.findMany({
      orderBy: [{ order: 'asc' }, { dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.scheduleActivity.findUnique({
      where: { id },
      include: { exceptions: true },
    });
    if (!item)
      throw new NotFoundException(`Schedule activity "${id}" not found`);
    return item;
  }

  async findPublishedOccurrences(fromValue: string, toValue: string) {
    const from = dateAtUtcMidnight(fromValue);
    const to = dateAtUtcMidnight(toValue);
    if (from >= to) throw new BadRequestException('"to" must be after "from"');

    const activities = await this.prisma.scheduleActivity.findMany({
      where: { published: true, startDate: { lt: to } },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
      include: { exceptions: true },
    });

    return activities.flatMap((activity) =>
      this.expandOccurrences(activity, from, to),
    );
  }

  async addException(activityId: string, date: string) {
    await this.findOneAny(activityId);
    const day = dateAtUtcMidnight(date);
    return this.prisma.scheduleException.upsert({
      where: {
        scheduleActivityId_date: { scheduleActivityId: activityId, date: day },
      },
      create: { scheduleActivityId: activityId, date: day },
      update: {},
    });
  }

  async removeException(activityId: string, date: string) {
    await this.prisma.scheduleException.deleteMany({
      where: { scheduleActivityId: activityId, date: dateAtUtcMidnight(date) },
    });
    return { success: true };
  }

  create(dto: CreateScheduleActivityDto) {
    this.validateTimes(dto.startTime, dto.endTime);
    return this.prisma.scheduleActivity.create({
      data: {
        ...dto,
        title: dto.title.trim(),
        className: dto.className?.trim() || null,
        location: dto.location?.trim() || null,
        startDate: dateAtUtcMidnight(dto.startDate),
      },
    });
  }

  async update(id: string, dto: UpdateScheduleActivityDto) {
    const current = await this.findOneAny(id);
    this.validateTimes(
      dto.startTime ?? current.startTime,
      dto.endTime ?? current.endTime,
    );

    return this.prisma.scheduleActivity.update({
      where: { id },
      data: {
        ...dto,
        title: dto.title?.trim(),
        className:
          dto.className === undefined
            ? undefined
            : dto.className.trim() || null,
        location:
          dto.location === undefined ? undefined : dto.location.trim() || null,
        startDate: dto.startDate ? dateAtUtcMidnight(dto.startDate) : undefined,
      },
    });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.scheduleActivity.delete({ where: { id } });
  }

  private validateTimes(startTime: string, endTime: string) {
    if (startTime >= endTime) {
      throw new BadRequestException('End time must be after start time');
    }
  }

  private expandOccurrences(
    activity: ScheduleActivity & { exceptions: { date: Date }[] },
    from: Date,
    to: Date,
  ) {
    const anchor = dateAtUtcMidnight(activity.startDate);
    const offset = (activity.dayOfWeek - isoDayOfWeek(anchor) + 7) % 7;
    const firstOccurrence = new Date(anchor.getTime() + offset * DAY_MS);
    const excludedDates = new Set(
      activity.exceptions.map((exception) => dateKey(exception.date)),
    );
    const events: ScheduleOccurrence[] = [];

    for (let week = 0; week < activity.recurrenceWeeks; week += 1) {
      const occurrence = new Date(
        firstOccurrence.getTime() + week * 7 * DAY_MS,
      );
      if (occurrence < from || occurrence >= to) continue;

      const occurrenceDate = dateKey(occurrence);
      if (excludedDates.has(occurrenceDate)) continue;

      events.push({
        id: `${activity.id}-${occurrenceDate}`,
        activityId: activity.id,
        title: activity.title,
        category: activity.category,
        className: activity.className,
        location: activity.location,
        start: `${occurrenceDate}T${activity.startTime}:00+07:00`,
        end: `${occurrenceDate}T${activity.endTime}:00+07:00`,
        allDay: false,
      });
    }

    return events;
  }
}
