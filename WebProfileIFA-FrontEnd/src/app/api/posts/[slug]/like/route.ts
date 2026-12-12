import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const SLUG_RE = /^[a-z0-9-]{1,180}$/;

type Params = { params: Promise<{ slug: string }> };

// Public like toggle: same trust model as /api/comments — only a logged-in
// site user can like, and only ever with their own verified email.
export async function POST(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Google untuk menyukai post ini." },
      { status: 401 },
    );
  }

  const { slug } = await params;
  if (!SLUG_RE.test(slug)) {
    return NextResponse.json({ message: "Invalid post slug" }, { status: 400 });
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/posts/${encodeURIComponent(slug)}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ email: user.email }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Like toggle proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
