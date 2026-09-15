import {
  softwareSecurityMeetings,
  softwareSecurityReferences,
} from "@/data/software-security-course";
import type { AdminCourseMaterial } from "@/lib/adminApi";
import type { MaterialFormValues } from "./MaterialForm";

export function materialInitialValues(
  courseName: string,
  material: AdminCourseMaterial,
): Partial<MaterialFormValues> {
  const fallback =
    courseName.trim().toLocaleLowerCase("id-ID") === "keamanan dalam perangkat lunak"
      ? softwareSecurityMeetings.find((meeting) => meeting.number === material.meetingNumber)
      : undefined;

  const referenceLines = fallback?.references?.map((key) => {
    const reference = softwareSecurityReferences[key];
    return `${reference.title} | ${reference.url}`;
  });

  return {
    meetingNumber: String(material.meetingNumber),
    phase: material.phase || fallback?.phase || "",
    title: material.title || fallback?.title || "",
    overview: material.overview || fallback?.overview || "",
    objectives: material.objectives || fallback?.objectives.join("\n") || "",
    topics: material.topics || fallback?.topics.join("\n") || "",
    activity: material.activity || fallback?.activity || "",
    deliverable: material.deliverable || fallback?.deliverable || "",
    assessment: material.assessment || fallback?.assessment || "",
    readingScope: material.readingScope || fallback?.readingScope || "",
    references: material.references || referenceLines?.join("\n") || "",
    materialUrl: material.materialUrl || "",
    releaseAt: toLocalDateTimeInput(material.releaseAt),
    published: material.published,
    accessCode: material.accessCode || "",
    accessCodeEnabled: material.accessCodeEnabled,
  };
}

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
