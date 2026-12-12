import { clearResetTokenCookie, getResetTokenCookie } from "@/lib/resetTokenCookie";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const token = await getResetTokenCookie();
  if (!token) {
    return NextResponse.json({ message: "Reset link is invalid or has expired." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.newPassword) {
    return NextResponse.json({ message: "New password is required" }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await fetch(`${API_URL}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword: body.newPassword }),
    });
  } catch (error) {
    console.error("Failed to reach backend reset-password endpoint:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await backendRes.text();
  const response = new NextResponse(text, {
    status: backendRes.status,
    headers: { "Content-Type": backendRes.headers.get("Content-Type") || "application/json" },
  });
  if (backendRes.ok) clearResetTokenCookie(response);
  return response;
}
