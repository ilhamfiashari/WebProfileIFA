import { getT } from "@/i18n/server";
import { downloadRestrictedResponse } from "@/lib/download-restricted";
import { getManagedSoftwareSecurityMeetings } from "@/lib/managed-software-security";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { buildSoftwareSecurityCourseHtml } from "@/lib/software-security-html";
import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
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
      "/courses/keamanan-dalam-perangkat-lunak",
    );
  }

  const meetings = await getManagedSoftwareSecurityMeetings();
  return new Response(buildSoftwareSecurityCourseHtml(meetings, locale), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="materi-keamanan-dalam-perangkat-lunak-16-pertemuan.html"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
