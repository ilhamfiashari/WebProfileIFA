import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  let body: { token?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw) body = JSON.parse(raw) as { token?: unknown };
  } catch {
    return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400 });
  }

  // Path 1: One-click token unsubscribe from an email link.
  if (typeof body.token === "string" && body.token.trim().length > 0) {
    const token = body.token.trim();
    if (!TOKEN_RE.test(token)) {
      return NextResponse.json({ unsubscribed: true }, { status: 200 });
    }
    try {
      const res = await fetch(
        `${API_URL}/posts/newsletter/unsubscribe/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { ...clientIpHeaders(request) },
          cache: "no-store",
        },
      );
      const text = await res.text();
      return new NextResponse(text, {
        status: res.status,
        headers: {
          "Content-Type": res.headers.get("Content-Type") || "application/json",
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      console.error("Token unsubscribe proxy failed:", error);
      return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
    }
  }

  // Path 2: Logged-in user unsubscribes their own verified email.
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login terlebih dahulu." }, { status: 401 });
  }

  try {
    const res = await serviceFetch(user.email, `${API_URL}/posts/newsletter/unsubscribe`, {
      method: "POST",
      headers: { ...clientIpHeaders(request) },
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Newsletter unsubscribe proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
