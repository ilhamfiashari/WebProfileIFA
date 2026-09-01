import { buildSoftwareSecurityCourseHtml } from "@/lib/software-security-html";
import { getManagedSoftwareSecurityMeetings } from "@/lib/managed-software-security";

export async function GET() {
  const meetings = await getManagedSoftwareSecurityMeetings();
  return new Response(buildSoftwareSecurityCourseHtml(meetings), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="materi-keamanan-dalam-perangkat-lunak-16-pertemuan.html"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
