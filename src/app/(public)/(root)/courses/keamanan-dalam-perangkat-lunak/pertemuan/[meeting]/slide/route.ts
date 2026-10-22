import { readFile } from "node:fs/promises";
import path from "node:path";
import { getT } from "@/i18n/server";
import { downloadRestrictedResponse } from "@/lib/download-restricted";
import type { NextRequest } from "next/server";

import {
  formatManagedReleaseAt,
  getManagedSoftwareSecurityMeetings,
  isManagedMeetingReleased,
} from "@/lib/managed-software-security";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { canBypassReleaseGate, canDownloadMaterials, getCurrentUser } from "@/lib/userSession";

const MATERIALS_DIR = path.join(process.cwd(), "materials", "software-security");

type SlideRouteContext = {
  params: Promise<{ meeting: string }>;
};

export async function GET(request: NextRequest, { params }: SlideRouteContext) {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  if (!user) {
    const loginUrl = new URL("/api/auth/google/login", getPublicOrigin(request));
    loginUrl.searchParams.set(
      "redirect_to",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return Response.redirect(loginUrl, 307);
  }
  if (!(await canDownloadMaterials(user))) {
    return downloadRestrictedResponse(
      request,
      t("Materi hanya dapat diunduh dengan akun @if.itera.ac.id atau @student.itera.ac.id."),
      `/courses/keamanan-dalam-perangkat-lunak/pertemuan/${(await params).meeting}`,
    );
  }

  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  if (!meeting) {
    return new Response(t("Materi tidak ditemukan."), { status: 404 });
  }

  if (!isManagedMeetingReleased(meeting) && !canBypassReleaseGate(user)) {
    return new Response(
      t("Materi Pertemuan {n} belum dibuka. Materi akan tersedia mulai {date}.", {
        n: meeting.number,
        date: formatManagedReleaseAt(meeting, locale),
      }),
      { status: 403 },
    );
  }

  const meetingNumber = String(meeting.number).padStart(2, "0");
  const fileName = `Pertemuan-${meetingNumber}.pdf`;

  let file: Buffer;
  try {
    file = await readFile(path.join(MATERIALS_DIR, fileName));
  } catch {
    return new Response(t("Slide untuk pertemuan ini belum diunggah."), { status: 404 });
  }

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="keamanan-perangkat-lunak-${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
