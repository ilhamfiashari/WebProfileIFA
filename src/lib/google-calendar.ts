import "server-only";

const JAKARTA_TIME_ZONE = "Asia/Jakarta";

type GoogleCalendarDate = {
  date?: string;
  dateTime?: string;
  timeZone?: string;
};

type GoogleCalendarEvent = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  htmlLink?: string;
  start?: GoogleCalendarDate;
  end?: GoogleCalendarDate;
};

type GoogleCalendarResponse = {
  items?: GoogleCalendarEvent[];
};

export type PublicCalendarEvent = {
  id: string;
  activityId?: string;
  title: string;
  category?: string;
  className?: string;
  location?: string;
  htmlLink?: string;
  start: string;
  end: string;
  allDay: boolean;
  quota?: number | null;
  bookedCount?: number;
  /** Hybrid sessions only (quota = Sync Luring seats there): Async seats. */
  asyncQuota?: number | null;
  /** Active seats per mode; 0/0 for non-hybrid sessions. */
  bookedCountLuring?: number;
  bookedCountAsync?: number;
  // Only set for category "Bimbingan": "async" | "sync_luring" | "sync_daring" | "hybrid".
  bimbinganMode?: string | null;
  /** Hours before session start by which Riwayat Bimbingan must be filled (Bimbingan only, default 24). */
  fillDeadlineHours?: number;
  /** Legacy single reminder hours field. */
  fillReminderHours?: number | null;
  /** Post-fill session reminder timings (hours before start) for students who filled riwayat. */
  sessionReminderHours?: number[];
};

export type PublicCalendarResult = {
  status: "ready" | "embed-only" | "not-configured" | "error";
  events: PublicCalendarEvent[];
  calendarId?: string;
};

function monthBoundary(year: number, month: number) {
  const normalized = new Date(Date.UTC(year, month - 1, 1));
  const normalizedYear = normalized.getUTCFullYear();
  const normalizedMonth = normalized.getUTCMonth() + 1;

  return `${normalizedYear}-${String(normalizedMonth).padStart(2, "0")}-01T00:00:00+07:00`;
}

export async function getPublicCalendarEvents(
  year: number,
  month: number,
): Promise<PublicCalendarResult> {
  const calendarId = process.env.GOOGLE_CALENDAR_ID || process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ID;
  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY;

  if (!calendarId) {
    return { status: "not-configured", events: [] };
  }

  if (!apiKey) {
    return { status: "embed-only", events: [], calendarId };
  }

  const params = new URLSearchParams({
    key: apiKey,
    timeMin: monthBoundary(year, month),
    timeMax: monthBoundary(year, month + 1),
    timeZone: JAKARTA_TIME_ZONE,
    singleEvents: "true",
    orderBy: "startTime",
    showDeleted: "false",
    maxResults: "2500",
  });

  try {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
      { next: { revalidate: 300 } },
    );

    if (!response.ok) {
      return { status: "error", events: [], calendarId };
    }

    const data = (await response.json()) as GoogleCalendarResponse;
    const events = (data.items || [])
      .filter((event) => event.status !== "cancelled" && event.start && event.end)
      .map((event) => {
        const allDay = Boolean(event.start?.date);
        return {
          id: event.id,
          title: event.summary?.trim() || "Aktivitas",
          location: event.location?.trim() || undefined,
          htmlLink: event.htmlLink,
          start: event.start?.dateTime || event.start?.date || "",
          end: event.end?.dateTime || event.end?.date || "",
          allDay,
        };
      });

    return { status: "ready", events, calendarId };
  } catch {
    return { status: "error", events: [], calendarId };
  }
}
