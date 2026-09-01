import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  formatManagedReleaseAt,
  getManagedSoftwareSecurityMeetings,
  isManagedMeetingReleased,
} from "@/lib/managed-software-security";

const MATERIALS_DIR = path.join(process.cwd(), "materials", "software-security");

type SlideRouteContext = {
  params: Promise<{ meeting: string }>;
};

export async function GET(_request: Request, { params }: SlideRouteContext) {
  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  if (!meeting) {
    return new Response("Materi tidak ditemukan.", { status: 404 });
  }

  if (!isManagedMeetingReleased(meeting)) {
    return new Response(
      `Materi Pertemuan ${meeting.number} belum dibuka. Materi akan tersedia mulai ${formatManagedReleaseAt(meeting)}.`,
      { status: 403 },
    );
  }

  const meetingNumber = String(meeting.number).padStart(2, "0");
  const fileName = `Pertemuan-${meetingNumber}.pdf`;

  let file: Buffer;
  try {
    file = await readFile(path.join(MATERIALS_DIR, fileName));
  } catch {
    return new Response("Slide untuk pertemuan ini belum diunggah.", { status: 404 });
  }

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="keamanan-perangkat-lunak-${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
