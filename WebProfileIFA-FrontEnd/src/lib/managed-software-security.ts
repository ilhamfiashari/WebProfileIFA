import {
  type SoftwareSecurityMeeting,
  softwareSecurityMeetings,
} from "@/data/software-security-course";
import {
  softwareSecurityMeetingsEn,
  softwareSecurityPhaseEn,
} from "@/data/software-security-course.en";
import {
  formatReleaseDate,
  formatSoftwareSecurityReleaseAt,
  isSoftwareSecurityMeetingReleased,
} from "@/data/software-security-schedule";
import type { Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getCourseMaterials, getCourses } from "@/utils/api";

const TEXT_FIELDS = [
  "title",
  "overview",
  "activity",
  "deliverable",
  "assessment",
  "readingScope",
] as const;
const LIST_FIELDS = ["objectives", "topics"] as const;

/**
 * The built-in plan is written in Indonesian. For English visitors each field
 * that still holds that original text is swapped for the built-in English text;
 * anything the admin rewrote or translated in the CMS is left exactly as is.
 */
function withBuiltInEnglish(meeting: SoftwareSecurityMeeting): SoftwareSecurityMeeting {
  const original = softwareSecurityMeetings.find((item) => item.number === meeting.number);
  const english = softwareSecurityMeetingsEn[meeting.number];
  if (!original || !english) return meeting;

  const result: SoftwareSecurityMeeting = { ...meeting };
  for (const field of TEXT_FIELDS) {
    const translated = english[field];
    if (translated && meeting[field] === original[field]) result[field] = translated;
  }
  for (const field of LIST_FIELDS) {
    if (JSON.stringify(meeting[field]) === JSON.stringify(original[field])) {
      result[field] = english[field];
    }
  }
  result.phase = softwareSecurityPhaseEn[meeting.phase] ?? meeting.phase;
  return result;
}

async function localizeMeetings(meetings: SoftwareSecurityMeeting[]) {
  return (await getLocale()) === "en" ? meetings.map(withBuiltInEnglish) : meetings;
}

export async function getManagedSoftwareSecurityMeetings(): Promise<SoftwareSecurityMeeting[]> {
  return localizeMeetings(await loadManagedMeetings());
}

async function loadManagedMeetings(): Promise<SoftwareSecurityMeeting[]> {
  const courses = await getCourses();
  const course = courses.find(
    (item) => item.name.trim().toLocaleLowerCase("id-ID") === "keamanan dalam perangkat lunak",
  );
  if (!course) return softwareSecurityMeetings;

  const managed = await getCourseMaterials(course.id);
  if (managed === null) return softwareSecurityMeetings;

  return managed.map((item) => {
    const fallback = softwareSecurityMeetings.find(
      (meeting) => meeting.number === item.meetingNumber,
    );
    const lines = (value: string) =>
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const customReferences = lines(item.references).flatMap((line) => {
      const separator = line.lastIndexOf("|");
      if (separator < 0) return [];
      const title = line.slice(0, separator).trim();
      const url = line.slice(separator + 1).trim();
      return title && /^https:\/\//i.test(url) ? [{ title, url }] : [];
    });

    return {
      number: item.meetingNumber,
      phase: item.phase || fallback?.phase || "Materi Kuliah",
      title: item.title || fallback?.title || `Pertemuan ${item.meetingNumber}`,
      overview: item.overview || fallback?.overview || "Materi perkuliahan.",
      objectives: lines(item.objectives).length
        ? lines(item.objectives)
        : fallback?.objectives || [],
      topics: lines(item.topics).length ? lines(item.topics) : fallback?.topics || [],
      activity: item.activity || fallback?.activity || "",
      deliverable: item.deliverable || fallback?.deliverable || "",
      assessment: item.assessment || fallback?.assessment || "",
      readingScope: item.readingScope || fallback?.readingScope,
      references: item.references ? undefined : fallback?.references,
      customReferences: customReferences.length ? customReferences : undefined,
      releaseAt: item.releaseAt || undefined,
      files:
        item.files.length > 0
          ? item.files.map((file) => ({ ...file, materialId: item.id }))
          : undefined,
    };
  });
}

export function isManagedMeetingReleased(meeting: SoftwareSecurityMeeting, now = new Date()) {
  if (!meeting.releaseAt) return isSoftwareSecurityMeetingReleased(meeting.number, now);
  return new Date(meeting.releaseAt).getTime() <= now.getTime();
}

export function formatManagedReleaseAt(meeting: SoftwareSecurityMeeting, locale: Locale = "id") {
  if (!meeting.releaseAt) return formatSoftwareSecurityReleaseAt(meeting.number, locale);
  return formatReleaseDate(new Date(meeting.releaseAt), locale);
}
