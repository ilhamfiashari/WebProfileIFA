import { getManagedSoftwareSecurityMeetings } from "@/lib/managed-software-security";
import { buildSoftwareSecurityMeetingHtml } from "@/lib/software-security-html";

type DownloadRouteContext = {
  params: Promise<{ meeting: string }>;
};

export async function GET(_request: Request, { params }: DownloadRouteContext) {
  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  if (!meeting) {
    return new Response("Materi tidak ditemukan.", { status: 404 });
  }

  const meetingNumber = String(meeting.number).padStart(2, "0");

  return new Response(buildSoftwareSecurityMeetingHtml(meeting), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="keamanan-perangkat-lunak-pertemuan-${meetingNumber}.html"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
