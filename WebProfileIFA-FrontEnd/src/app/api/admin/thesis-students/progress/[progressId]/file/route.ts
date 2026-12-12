import { getAdminToken } from "@/lib/adminAuth";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ progressId: string }> };

// Uses the JWT-guarded admin download route, so the dosen can fetch any
// student's file while the student-facing route stays scoped to its own
// owner. The backend re-checks the bearer token independently.
export async function GET(request: NextRequest, { params }: Params) {
  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const { progressId } = await params;
  let res: Response;
  try {
    res = await fetch(
      `${API_URL}/thesis-students/progress/${encodeURIComponent(progressId)}/file`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );
  } catch (error) {
    console.error("Admin thesis progress file proxy failed:", error);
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
      "Content-Disposition": res.headers.get("Content-Disposition") || "attachment",
    },
  });
}
