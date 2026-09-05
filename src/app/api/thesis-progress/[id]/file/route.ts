import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// Any logged-in site user can fetch any progress file by its id — there is
// no per-file ownership check here or on the backend. That mirrors the
// course-material download route: these files aren't secret once a real
// login is required, and the id itself isn't guessable/enumerable in
// practice (cuid). Tightening this to "only the entry's own student" would
// mean threading the owner's email through and comparing it, which isn't
// worth it for a lecturer-and-a-handful-of-students file share.
export async function GET(request: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan Gmail." }, { status: 401 });
  }

  const { id } = await params;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/thesis-students/me/progress/${encodeURIComponent(id)}/file`, {
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis progress file proxy failed:", error);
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
