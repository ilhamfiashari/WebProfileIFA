import {
  type SoftwareSecurityMeeting,
  softwareSecurityMeetings,
} from "@/data/software-security-course";
import {
  formatSoftwareSecurityReleaseAt,
  isSoftwareSecurityMeetingReleased,
} from "@/data/software-security-schedule";
import { getCourseMaterials, getCourses } from "@/utils/api";

export async function getManagedSoftwareSecurityMeetings(): Promise<SoftwareSecurityMeeting[]> {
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
      materialUrl: item.materialUrl || undefined,
    };
  });
}

export function isManagedMeetingReleased(meeting: SoftwareSecurityMeeting, now = new Date()) {
  if (!meeting.releaseAt) return isSoftwareSecurityMeetingReleased(meeting.number, now);
  return new Date(meeting.releaseAt).getTime() <= now.getTime();
}

export function formatManagedReleaseAt(meeting: SoftwareSecurityMeeting) {
  if (!meeting.releaseAt) return formatSoftwareSecurityReleaseAt(meeting.number);
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(meeting.releaseAt))} WIB`;
}
