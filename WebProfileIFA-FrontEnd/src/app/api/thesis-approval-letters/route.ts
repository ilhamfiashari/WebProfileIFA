import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Login dulu." }, { status: 401 });
  try {
    const upstream = await serviceFetch(user.email, `${API_URL}/thesis-students/me/approval-letters?email=${encodeURIComponent(user.email)}`, {
      headers: clientIpHeaders(request), cache: "no-store",
    });
    return new NextResponse(await upstream.text(), { status: upstream.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Login dulu." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const type = body.type === "proposal" || body.type === "sidang" ? body.type : undefined;
  const submissionNote = typeof body.submissionNote === "string" ? body.submissionNote : undefined;
  if (!type) return NextResponse.json({ message: "Jenis surat tidak valid." }, { status: 400 });
  try {
    const upstream = await serviceFetch(user.email, `${API_URL}/thesis-students/me/approval-letters`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ email: user.email, type, submissionNote }), cache: "no-store",
    });
    return new NextResponse(await upstream.text(), { status: upstream.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
