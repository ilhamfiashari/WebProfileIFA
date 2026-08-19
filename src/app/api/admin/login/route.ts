import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/adminAuth";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

function readJwtExpirySeconds(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString("utf-8"));
    if (typeof payload.exp !== "number") return null;
    return Math.max(60, payload.exp - Math.floor(Date.now() / 1000));
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.username || !body?.password) {
    return NextResponse.json({ message: "Username and password are required" }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: body.username, password: body.password }),
    });
  } catch (error) {
    console.error("Failed to reach backend login endpoint:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  if (!backendRes.ok) {
    const error = await backendRes.json().catch(() => null);
    return NextResponse.json(
      { message: error?.message || "Login failed" },
      { status: backendRes.status },
    );
  }

  const data = await backendRes.json();
  const response = NextResponse.json({ success: true, username: data.user.username });

  response.cookies.set(ADMIN_COOKIE, data.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: readJwtExpirySeconds(data.accessToken) ?? 60 * 60 * 2,
  });

  return response;
}
