import { setAdminSessionCookie } from "@/lib/adminAuth";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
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
  setAdminSessionCookie(response, data.accessToken);
  return response;
}
