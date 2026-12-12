import { clientIpHeaders } from "@/lib/clientIp";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function GET(request: NextRequest) {
  if (!PERWALIAN_OPEN) {
    return NextResponse.json({ message: "Perwalian belum dibuka." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan akun kampus." }, { status: 401 });
  }
  try {
    const res = await serviceFetch(user.email, `${API_URL}/perwalian/me?email=${encodeURIComponent(user.email)}`, {
      headers: clientIpHeaders(request),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  } catch (error) {
    console.error("Perwalian access proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
