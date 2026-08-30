import { buildSoftwareSecurityCourseHtml } from "@/lib/software-security-html";

export function GET() {
  return new Response(buildSoftwareSecurityCourseHtml(), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="materi-keamanan-dalam-perangkat-lunak-16-pertemuan.html"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
