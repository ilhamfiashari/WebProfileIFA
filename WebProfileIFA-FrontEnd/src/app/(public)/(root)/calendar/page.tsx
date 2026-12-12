import type { Metadata } from "next";

import { getAdminToken, getAdminUser } from "@/lib/adminAuth";
import { listAllThesisStudents } from "@/lib/adminApi";
import { getPublicCalendarEvents } from "@/lib/google-calendar";
import { getCurrentUser } from "@/lib/userSession";
import {
  getMyBookings,
  getMyThesisProfile,
  getMyThesisProgress,
  getScheduleEvents,
} from "@/utils/api";
import MonthlyCalendar from "../../_components/calendar/monthly-calendar";
import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("calendar");
}

type CalendarPageProps = {
  searchParams: Promise<{ month?: string }>;
};

function currentJakartaMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return { year: value("year"), month: value("month") };
}

function selectedMonth(value: string | undefined, fallback: { year: number; month: number }) {
  const match = value?.match(/^(\d{4})-(\d{2})$/);
  if (!match) return fallback;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return fallback;

  return { year, month };
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const { t } = await getT();
  await assertMenuVisible("calendar");
  const current = currentJakartaMonth();
  const { month: monthParam } = await searchParams;
  const selected = selectedMonth(monthParam, current);
  const [calendar, scheduleResult, adminUser, adminToken, currentUser] = await Promise.all([
    getPublicCalendarEvents(selected.year, selected.month),
    getScheduleEvents(selected.year, selected.month),
    getAdminUser(),
    getAdminToken(),
    getCurrentUser(),
  ]);
  const isAdmin = Boolean(adminUser);
  const thesisStudents = isAdmin && adminToken ? await listAllThesisStudents(adminToken) : [];
  const currentUserEmail = currentUser?.email ?? null;
  const isThesisStudent =
    !isAdmin && currentUserEmail
      ? (await getMyThesisProfile(currentUserEmail)).profile !== null
      : false;
  const myBookings =
    !isAdmin && currentUserEmail
      ? (await getMyBookings(currentUserEmail)).filter(
          (booking) => !booking.noShowAt && !booking.cancelledAt,
        )
      : [];
  const myProgressDates =
    !isAdmin && currentUserEmail
      ? (await getMyThesisProgress(currentUserEmail)).map((entry) => entry.date.slice(0, 10))
      : [];
  const scheduleEvents = scheduleResult.events;
  const events = [...calendar.events, ...scheduleEvents].sort((a, b) =>
    a.start.localeCompare(b.start),
  );

  return (
    <PageContainer
      title={pagesConfig.calendar.title}
      description={pagesConfig.calendar.description}
    >
      <div className="mx-auto max-w-7xl">
        {calendar.status === "ready" ? (
          <MonthlyCalendar
            key={`${selected.year}-${selected.month}-ready`}
            year={selected.year}
            month={selected.month}
            events={events}
            currentMonthKey={monthKey(current.year, current.month)}
            isAdmin={isAdmin}
            thesisStudents={thesisStudents}
            currentUserEmail={currentUserEmail}
            isThesisStudent={isThesisStudent}
            myBookings={myBookings}
            myProgressDates={myProgressDates}
          />
        ) : (
          <div className="space-y-4">
            {(calendar.status === "error" || scheduleResult.failed) && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-300/50 bg-amber-100/50 p-4 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
                <Icons.warning className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {t("Daftar aktivitas belum dapat dimuat. Coba muat ulang halaman")}
                  {calendar.calendarId
                    ? t(" — tampilan Google Calendar tetap tersedia sebagai fallback.")
                    : "."}
                </p>
              </div>
            )}
            <MonthlyCalendar
              key={`${selected.year}-${selected.month}-fallback`}
              year={selected.year}
              month={selected.month}
              events={scheduleEvents}
              currentMonthKey={monthKey(current.year, current.month)}
              connected={false}
              isAdmin={isAdmin}
              thesisStudents={thesisStudents}
              currentUserEmail={currentUserEmail}
              isThesisStudent={isThesisStudent}
              myBookings={myBookings}
              myProgressDates={myProgressDates}
            />
            {calendar.calendarId && <GoogleCalendarEmbed calendarId={calendar.calendarId} />}
            {calendar.status === "embed-only" && (
              <p className="text-center text-xs text-muted-foreground">
                {t("Tambahkan server environment")} <code>GOOGLE_CALENDAR_API_KEY</code>{" "}
                {t("untuk mengaktifkan daftar aktivitas bulanan khusus website.")}
              </p>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
}

async function GoogleCalendarEmbed({ calendarId }: { calendarId: string }) {
  const { t } = await getT();
  const params = new URLSearchParams({
    src: calendarId,
    ctz: "Asia/Jakarta",
    mode: "MONTH",
    showTitle: "0",
    showPrint: "0",
    showTabs: "0",
    showCalendars: "0",
    showTz: "0",
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background">
      <iframe
        src={`https://calendar.google.com/calendar/embed?${params}`}
        className="h-160 w-full"
        style={{ border: 0 }}
        title={t("Google Calendar")}
      />
    </div>
  );
}
