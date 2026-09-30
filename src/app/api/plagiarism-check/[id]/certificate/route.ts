import { clientIpHeaders } from "@/lib/clientIp";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
type Params = { params: Promise<{ id: string }> };

// The session email is authoritative. The backend additionally resolves the
// certificate through the matching thesisStudentId, preventing ID swapping.
export async function GET(request: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Login dulu dengan Gmail." }, { status: 401 });
  const { id } = await params;
  try {
    const upstream = await serviceFetch(
      user.email,
      `${API_URL}/plagiarism-checks/me/${encodeURIComponent(id)}/certificate?email=${encodeURIComponent(user.email)}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
    if (!upstream.ok || !upstream.body) {
      return new NextResponse(await upstream.text().catch(() => ""), { status: upstream.status });
    }
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
        "Content-Disposition": upstream.headers.get("Content-Disposition") || "attachment",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Turnitin certificate proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
