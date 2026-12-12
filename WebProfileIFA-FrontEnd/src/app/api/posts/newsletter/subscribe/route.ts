import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  let body: { email?: unknown; website?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; website?: unknown };
  } catch {
    return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const website = typeof body.website === "string" ? body.website.slice(0, 200) : "";

  if (!email || email.length > 254 || !BASIC_EMAIL_RE.test(email)) {
    return NextResponse.json({ message: "Masukkan alamat email yang valid." }, { status: 400 });
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/posts/newsletter/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ email, website }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Newsletter subscribe proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "application/json",
      "Cache-Control": "no-store",
    },
  });
}
