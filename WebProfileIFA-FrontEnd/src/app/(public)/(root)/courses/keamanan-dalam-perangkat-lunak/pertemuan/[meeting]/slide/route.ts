import { constants, access, readFile } from "node:fs/promises";
import path from "node:path";
import { getT } from "@/i18n/server";
import type { NextRequest } from "next/server";

import {
  formatManagedReleaseAt,
  getManagedSoftwareSecurityMeetings,
  isManagedMeetingReleased,
} from "@/lib/managed-software-security";
import {
  isMaterialCheck,
  materialCheckOk,
  materialRestrictedResponse,
  materialUnavailableResponse,
} from "@/lib/material-unavailable";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { canBypassReleaseGate, canDownloadMaterials, getCurrentUser } from "@/lib/userSession";

const MATERIALS_DIR = path.join(process.cwd(), "materials", "software-security");
const COURSE_PATH = "/courses/keamanan-dalam-perangkat-lunak";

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
    return materialRestrictedResponse(
      request,
      t("Materi hanya dapat diunduh dengan akun @if.itera.ac.id atau @student.itera.ac.id."),
      `${COURSE_PATH}/pertemuan/${(await params).meeting}`,
    );
  }

  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  if (!meeting) {
    return materialUnavailableResponse(
      request,
      "notfound",
      404,
      t("Materi tidak ditemukan."),
      COURSE_PATH,
    );
  }
  const meetingPath = `${COURSE_PATH}/pertemuan/${meeting.number}`;

  if (!isManagedMeetingReleased(meeting) && !canBypassReleaseGate(user)) {
    return materialUnavailableResponse(
      request,
      "unreleased",
      403,
      t("Materi Pertemuan {n} belum dibuka. Materi akan tersedia mulai {date}.", {
        n: meeting.number,
        date: formatManagedReleaseAt(meeting, locale),
      }),
      meetingPath,
    );
  }

  const meetingNumber = String(meeting.number).padStart(2, "0");
  const fileName = `Pertemuan-${meetingNumber}.pdf`;
  const filePath = path.join(MATERIALS_DIR, fileName);
  const notUploaded = () =>
    materialUnavailableResponse(
      request,
      "notfound",
      404,
      t("Slide untuk pertemuan ini belum diunggah."),
      meetingPath,
    );

  // The pre-flight check only needs to know the slide is readable.
  if (isMaterialCheck(request)) {
    try {
      await access(filePath, constants.R_OK);
    } catch {
      return notUploaded();
    }
    return materialCheckOk(false);
  }

  let file: Buffer;
  try {
    file = await readFile(filePath);
  } catch {
    return notUploaded();
  }

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="keamanan-perangkat-lunak-${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
