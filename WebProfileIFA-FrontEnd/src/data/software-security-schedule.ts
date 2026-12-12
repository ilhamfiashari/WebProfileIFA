import { type Locale, intlTag } from "@/i18n/config";

const WEEK_1_RELEASE_AT = new Date("2026-09-02T23:00:00+07:00");
const WEEK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export function getSoftwareSecurityMeetingReleaseAt(meetingNumber: number): Date {
  return new Date(WEEK_1_RELEASE_AT.getTime() + (meetingNumber - 1) * WEEK_INTERVAL_MS);
}

export function isSoftwareSecurityMeetingReleased(
  meetingNumber: number,
  now: Date = new Date(),
): boolean {
  return now.getTime() >= getSoftwareSecurityMeetingReleaseAt(meetingNumber).getTime();
}

export function formatReleaseDate(date: Date, locale: Locale = "id"): string {
  return `${new Intl.DateTimeFormat(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    dateStyle: "full",
    timeStyle: "short",
  }).format(date)} WIB`;
}

export function formatSoftwareSecurityReleaseAt(
  meetingNumber: number,
  locale: Locale = "id",
): string {
  return formatReleaseDate(getSoftwareSecurityMeetingReleaseAt(meetingNumber), locale);
}
