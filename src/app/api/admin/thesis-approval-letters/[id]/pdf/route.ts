import { getAdminToken } from "@/lib/adminAuth";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
type Params = { params: Promise<{ id: string }> };
export async function GET(_request: NextRequest, { params }: Params) {
  const token = await getAdminToken();
  if (!token) return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  const { id } = await params;
  try {
    const upstream = await fetch(`${API_URL}/thesis-students/approval-letters/${encodeURIComponent(id)}/pdf`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!upstream.ok || !upstream.body) return new NextResponse(await upstream.text(), { status: upstream.status });
    return new NextResponse(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
      "Content-Disposition": upstream.headers.get("Content-Disposition") || "attachment; filename=surat-persetujuan.pdf",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
