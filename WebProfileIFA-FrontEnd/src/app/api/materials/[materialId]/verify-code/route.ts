import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ materialId: string }> };

// Public access-code check for the "quiz code" material gate: only a
// logged-in, entitled student can attempt a code, and only ever against
// their own verified email — same trust model as /api/posts/[slug]/like.
export async function POST(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user || !(await canDownloadMaterials(user))) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const code = typeof body?.code === "string" ? body.code : "";
  if (!code.trim()) {
    return NextResponse.json({ message: "Kode akses wajib diisi." }, { status: 400 });
  }

  const { materialId } = await params;

  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/course-materials/${encodeURIComponent(materialId)}/verify-access-code`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
        body: JSON.stringify({ code, email: user.email }),
        cache: "no-store",
      },
    );
  } catch (error) {
    console.error("Access code verification proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
