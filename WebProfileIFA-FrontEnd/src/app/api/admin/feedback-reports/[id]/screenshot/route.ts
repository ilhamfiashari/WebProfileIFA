import { getAdminToken } from "@/lib/adminAuth";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// Unlike the thesis-progress file route, the backend's screenshot endpoint
// is JwtAuthGuard-protected — it needs the admin token forwarded as a
// Bearer header, the same as proxyAdminRequest does for JSON responses.
export async function GET(request: NextRequest, { params }: Params) {
  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/feedback-reports/${encodeURIComponent(id)}/screenshot`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Feedback report screenshot proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    return new NextResponse(text || null, { status: res.status });
  }

  return new NextResponse(res.body, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
      "Content-Disposition": res.headers.get("Content-Disposition") || "inline",
    },
  });
}
