import { getT } from "@/i18n/server";
import { getManagedSoftwareSecurityMeetings } from "@/lib/managed-software-security";
import {
  isMaterialCheck,
  materialCheckOk,
  materialRestrictedResponse,
  materialUnavailableResponse,
} from "@/lib/material-unavailable";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { buildSoftwareSecurityMeetingHtml } from "@/lib/software-security-html";
import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import type { NextRequest } from "next/server";

type DownloadRouteContext = {
  params: Promise<{ meeting: string }>;
};

export async function GET(request: NextRequest, { params }: DownloadRouteContext) {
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
      `/courses/keamanan-dalam-perangkat-lunak/pertemuan/${(await params).meeting}`,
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
      "/courses/keamanan-dalam-perangkat-lunak",
    );
  }
  if (isMaterialCheck(request)) return materialCheckOk(true);

  const meetingNumber = String(meeting.number).padStart(2, "0");

  return new Response(buildSoftwareSecurityMeetingHtml(meeting, locale), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="keamanan-perangkat-lunak-pertemuan-${meetingNumber}.html"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
