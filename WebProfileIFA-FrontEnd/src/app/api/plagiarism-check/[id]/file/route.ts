import { clientIpHeaders } from "@/lib/clientIp";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// A student may download the BAP for any of their OWN past submissions,
// not just the latest — the backend resolves ownership by matching the
// row's thesisStudentId against the session's own email, so a caller can't
// substitute another student's row id to reach their document.
export async function GET(request: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan Gmail." }, { status: 401 });
  }

  const { id } = await params;

  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/plagiarism-checks/me/${encodeURIComponent(id)}/file?email=${encodeURIComponent(user.email)}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Plagiarism check history file proxy failed:", error);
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
