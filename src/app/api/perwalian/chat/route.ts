import { clientIpHeaders } from "@/lib/clientIp";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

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
  const question = typeof body?.question === "string" ? body.question : "";
  if (!question.trim()) {
    return NextResponse.json({ message: "Pertanyaan tidak boleh kosong." }, { status: 400 });
  }
  const preferredMode = body?.preferredMode === "search" ? "search" : undefined;

  try {
    const res = await serviceFetch(user.email, `${API_URL}/perwalian-chatbot/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ question, ...(preferredMode ? { preferredMode } : {}) }),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  } catch (error) {
    console.error("Perwalian chat proxy failed:", error);
    return NextResponse.json({ message: "Tidak bisa menghubungi server." }, { status: 502 });
  }
}
