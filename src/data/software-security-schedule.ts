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

const releaseDateFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "full",
  timeStyle: "short",
});

export function formatSoftwareSecurityReleaseAt(meetingNumber: number): string {
  return `${releaseDateFormatter.format(getSoftwareSecurityMeetingReleaseAt(meetingNumber))} WIB`;
}
