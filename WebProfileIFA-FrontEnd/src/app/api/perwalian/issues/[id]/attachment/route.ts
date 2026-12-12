import { clientIpHeaders } from "@/lib/clientIp";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// The backend resolves ownership from the service token's email, so another
// student's issue id 404s here.
export async function GET(request: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan akun kampus." }, { status: 401 });
  }

  const { id } = await params;
  let res: Response;
  try {
    res = await serviceFetch(
      user.email,
      `${API_URL}/perwalian/issues/me/${encodeURIComponent(id)}/attachment`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Perwalian issue attachment proxy failed:", error);
    return NextResponse.json({ message: "Tidak bisa menghubungi server." }, { status: 502 });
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
      "Cache-Control": "private, no-store",
    },
  });
}
