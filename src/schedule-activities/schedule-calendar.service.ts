import { Injectable, Logger } from '@nestjs/common';
import { buildCalendar, type IcsEvent } from '../common/ics';
import { PrismaService } from '../prisma/prisma.service';
import { BIMBINGAN_MODE_LABEL } from '../thesis-students/student-email-copy';
import { bookingSeatMode, isHybrid } from './hybrid';
import { dateKey, expandOccurrences } from './schedule-activities.service';

const CALENDAR_NAME = 'Jadwal Ilham Firman Ashari';
const ALARM_MINUTES = 30;
// Defence against a misconfigured recurrenceWeeks (the DTO caps it at 52, so
// real data never gets near this).
const MAX_OCCURRENCES = 5000;
// expandOccurrences() filters to a [from, to) window; the export wants all of it.
const ALL_FROM = new Date(0);
const ALL_TO = new Date('9999-12-31T00:00:00.000Z');

@Injectable()
export class ScheduleCalendarService {
  private readonly logger = new Logger(ScheduleCalendarService.name);
  // An instance field only so a spec can lower it.
  private maxOccurrences = MAX_OCCURRENCES;

  constructor(private readonly prisma: PrismaService) {}

  /** The admin's published schedule as an iCalendar document, for importing
   * into Google Calendar / Outlook / Apple Calendar. */
  async exportAdminCalendar(): Promise<string> {
    // The dosen's own calendar: published series plus the manual sessions
    // they recorded (real meetings with a student, labelled "(Manual)").
    const activities = await this.prisma.scheduleActivity.findMany({
      where: { OR: [{ published: true }, { isManual: true }] },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
      include: {
        exceptions: true,
        bookings: { include: { thesisStudent: true } },
      },
    });

    const events: IcsEvent[] = [];
    let truncated = false;

    for (const activity of activities) {
      // Never let a bad recurrenceWeeks spin the expansion loop either.
      const budget = this.maxOccurrences - events.length;
      const occurrences = expandOccurrences(
        {
          ...activity,
          recurrenceWeeks: Math.min(activity.recurrenceWeeks, budget + 1),
        },
        ALL_FROM,
        ALL_TO,
      );

      // Per date: every student on the session, plus (hybrid only) the same
      // list split by the seat each one picked.
      const studentsByDate = new Map<string, string[]>();
      const luringByDate = new Map<string, string[]>();
      const asyncByDate = new Map<string, string[]>();
      const push = (map: Map<string, string[]>, key: string, label: string) =>
        map.set(key, [...(map.get(key) ?? []), label]);
      for (const booking of activity.bookings) {
        // noShowAt also covers cancelledAt (set together by the dosen).
        if (booking.noShowAt || booking.cancelledAt) continue;
        const key = dateKey(booking.date);
        const label = `${booking.thesisStudent.nim} – ${booking.thesisStudent.name ?? '-'}`;
        push(studentsByDate, key, label);
        const seat = bookingSeatMode(activity.bimbinganMode, booking.seatMode);
        if (seat === 'async') push(asyncByDate, key, label);
        else if (seat === 'sync_luring') push(luringByDate, key, label);
      }

      for (const occurrence of occurrences) {
        if (events.length >= this.maxOccurrences) {
          truncated = true;
          break;
        }
        const day = occurrence.start.slice(0, 10);
        const descriptionLines = [occurrence.category];
        const modeLabel = occurrence.bimbinganMode
          ? BIMBINGAN_MODE_LABEL[occurrence.bimbinganMode]?.id
          : undefined;
        if (modeLabel) descriptionLines.push(`Mode: ${modeLabel}`);
        if (occurrence.category === 'Bimbingan') {
          if (isHybrid(occurrence.bimbinganMode)) {
            // A group's heading appears only when that group has students,
            // so an empty session adds nothing beyond the quota line.
            const luring = luringByDate.get(day) ?? [];
            const asyncSeats = asyncByDate.get(day) ?? [];
            descriptionLines.push(
              `Kuota: Sync Luring ${occurrence.quota ?? '-'} · Async ${occurrence.asyncQuota ?? '-'}`,
            );
            if (luring.length) descriptionLines.push('Sync Luring:', ...luring);
            if (asyncSeats.length)
              descriptionLines.push('Async:', ...asyncSeats);
          } else {
            descriptionLines.push(...(studentsByDate.get(day) ?? []));
          }
        }

        events.push({
          uid: `${activity.id}-${day.replace(/-/g, '')}@ilhamfirmanashari.my.id`,
          start: new Date(occurrence.start),
          end: new Date(occurrence.end),
          summary:
            (occurrence.className
              ? `${occurrence.title} — ${occurrence.className}`
              : occurrence.title) +
            (isHybrid(occurrence.bimbinganMode) ? ' (Hybrid)' : '') +
            (activity.isManual ? ' (Manual)' : ''),
          location: occurrence.location ?? undefined,
          description: descriptionLines.join('\n'),
          alarmMinutes: ALARM_MINUTES,
        });
      }
      if (truncated) break;
    }

    if (truncated) {
      this.logger.warn(
        `Calendar export stopped at ${this.maxOccurrences} occurrences; check for a misconfigured recurrenceWeeks.`,
      );
    }
    return buildCalendar(events, CALENDAR_NAME);
  }
}
