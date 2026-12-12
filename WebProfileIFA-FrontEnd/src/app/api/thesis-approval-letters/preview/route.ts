import { clientIpHeaders } from "@/lib/clientIp";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// GET, not POST: the wizard points its <iframe> (and its download link)
// straight at this URL, same as the admin Perwalian preview modal does for
// its own routes. A blob: URL built from a POST response is blocked by the
// frame-src CSP directive, which only allows same-origin page URLs.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Login dulu." }, { status: 401 });
  const type = request.nextUrl.searchParams.get("type");
  if (type !== "proposal" && type !== "sidang") {
    return NextResponse.json({ message: "Jenis surat tidak valid." }, { status: 400 });
  }
  try {
    const upstream = await serviceFetch(
      user.email,
      `${API_URL}/thesis-students/me/approval-letters/preview?email=${encodeURIComponent(user.email)}&type=${type}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
    if (!upstream.ok || !upstream.body) return new NextResponse(await upstream.text(), { status: upstream.status });
    return new NextResponse(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
      "Content-Disposition": upstream.headers.get("Content-Disposition") || "inline; filename=pratinjau.pdf",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
