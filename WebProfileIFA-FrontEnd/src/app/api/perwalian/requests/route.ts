import { clientIpHeaders } from "@/lib/clientIp";
import { getLocale } from "@/i18n/server";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Email is intentionally taken from the signed-in session. A browser cannot
// submit an application under another student's campus identity.
export async function POST(request: NextRequest) {
  if (!PERWALIAN_OPEN) {
    return NextResponse.json({ message: "Perwalian belum dibuka." }, { status: 403 });
  }
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan akun kampus." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Data tidak valid." }, { status: 400 });
  }
  try {
    const res = await serviceFetch(user.email, `${API_URL}/perwalian/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ ...body, email: user.email, locale: await getLocale() }),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  } catch (error) {
    console.error("Perwalian request proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
