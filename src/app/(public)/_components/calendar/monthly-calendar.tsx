import Link from "next/link";

import type { PublicCalendarEvent } from "@/lib/google-calendar";
import { Icons } from "../common/icons";
import { buttonVariants } from "../ui/button";

const TIME_ZONE = "Asia/Jakarta";
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

type MonthlyCalendarProps = {
  year: number;
  month: number;
  events: PublicCalendarEvent[];
  currentMonthKey: string;
  connected?: boolean;
};

function monthKey(year: number, month: number) {
  const value = new Date(Date.UTC(year, month - 1, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}

function adjacentMonth(year: number, month: number, offset: number) {
  const value = new Date(Date.UTC(year, month - 1 + offset, 1));
  return monthKey(value.getUTCFullYear(), value.getUTCMonth() + 1);
}

function jakartaDateKey(value: string, allDay: boolean) {
  if (allDay) return value.slice(0, 10);

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatTime(event: PublicCalendarEvent) {
  if (event.allDay) return "Sepanjang hari";

  const formatter = new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  return `${formatter.format(new Date(event.start))}–${formatter.format(new Date(event.end))} WIB`;
}

function formatAgendaDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function currentJakartaDateKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export default function MonthlyCalendar({
  year,
  month,
  events,
  currentMonthKey,
  connected = true,
}: MonthlyCalendarProps) {
  const selectedMonthKey = monthKey(year, month);
  const previousMonth = adjacentMonth(year, month, -1);
  const nextMonth = adjacentMonth(year, month, 1);
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingDays = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, index) => {
    const day = index - leadingDays + 1;
    return day >= 1 && day <= daysInMonth ? day : null;
  });

  const eventsByDate = new Map<string, PublicCalendarEvent[]>();
  for (const event of events) {
    const key = jakartaDateKey(event.start, event.allDay);
    const current = eventsByDate.get(key) || [];
    current.push(event);
    eventsByDate.set(key, current);
  }

  const groupedAgenda = Array.from(eventsByDate.entries()).sort(([a], [b]) => a.localeCompare(b));
  const todayKey = currentJakartaDateKey();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <span
              className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-muted-foreground"}`}
            />
            {connected ? "Terhubung ke Google Calendar" : "Preview kalender bulanan"}
          </div>
          <h2 className="mt-1 font-heading text-2xl capitalize text-foreground">{monthLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/calendar?month=${previousMonth}`}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label="Bulan sebelumnya"
          >
            <Icons.chevronLeft className="h-4 w-4" />
          </Link>
          {selectedMonthKey !== currentMonthKey && (
            <Link
              href={`/calendar?month=${currentMonthKey}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Bulan ini
            </Link>
          )}
          <Link
            href={`/calendar?month=${nextMonth}`}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label="Bulan berikutnya"
          >
            <Icons.chevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="grid grid-cols-7 border-b border-border bg-muted/50">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="px-1 py-3 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs"
              >
                {weekday}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="min-h-20 border-b border-r border-border bg-muted/20 sm:min-h-29"
                  />
                );
              }

              const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayEvents = eventsByDate.get(key) || [];
              const isToday = key === todayKey;

              return (
                <div
                  key={key}
                  className="min-h-20 border-b border-r border-border p-1.5 sm:min-h-29 sm:p-2"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold sm:text-sm ${
                      isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                    }`}
                  >
                    {day}
                  </span>

                  <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                    {dayEvents.slice(0, 3).map((event) => (
                      <span key={event.id} className="h-1.5 w-1.5 rounded-full bg-primary" />
                    ))}
                  </div>

                  <div className="mt-1 hidden space-y-1 sm:block">
                    {dayEvents.slice(0, 2).map((event) => (
                      <div
                        key={event.id}
                        className="truncate rounded-md bg-primary/10 px-1.5 py-1 text-[11px] font-medium text-primary"
                        title={event.title}
                      >
                        {event.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <p className="px-1 text-[10px] font-medium text-muted-foreground">
                        +{dayEvents.length - 2} aktivitas
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="rounded-2xl border border-border bg-background p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Agenda Bulanan
              </p>
              <h2 className="mt-1 font-heading text-xl text-foreground">
                {events.length} Aktivitas
              </h2>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icons.calendar className="h-5 w-5" />
            </div>
          </div>

          {groupedAgenda.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium text-foreground">Belum ada aktivitas bulan ini</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Aktivitas baru di Google Calendar akan tampil otomatis.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {groupedAgenda.map(([dateKey, dateEvents]) => (
                <section key={dateKey}>
                  <h3 className="mb-2 text-xs font-semibold capitalize text-muted-foreground">
                    {formatAgendaDate(dateKey)}
                  </h3>
                  <div className="space-y-2">
                    {dateEvents.map((event) => {
                      const content = (
                        <>
                          <p className="font-semibold leading-snug text-foreground">
                            {event.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Icons.clock className="h-3.5 w-3.5 shrink-0" />
                            {formatTime(event)}
                          </p>
                          {event.location && (
                            <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                              <Icons.location className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{event.location}</span>
                            </p>
                          )}
                        </>
                      );

                      return event.htmlLink ? (
                        <a
                          key={event.id}
                          href={event.htmlLink}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/30"
                        >
                          {content}
                        </a>
                      ) : (
                        <div key={event.id} className="rounded-xl border border-border p-3">
                          {content}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
