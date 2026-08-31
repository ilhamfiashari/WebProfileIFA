import { proxyPublicAuthRequest } from "@/lib/publicAuthProxy";
import {
  RESET_TOKEN_COOKIE,
  RESET_TOKEN_PATTERN,
  resetTokenCookieOptions,
} from "@/lib/resetTokenCookie";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export async function GET() {
  const token = (await cookies()).get(RESET_TOKEN_COOKIE)?.value || "";
  return NextResponse.json(
    { valid: RESET_TOKEN_PATTERN.test(token) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const token = (await cookies()).get(RESET_TOKEN_COOKIE)?.value || "";
  if (!RESET_TOKEN_PATTERN.test(token)) {
    return NextResponse.json(
      { message: "Reset link is invalid, expired, or has already been used" },
      { status: 400 },
    );
  }

  const body = await request.json().catch(() => null);
  const response = await proxyPublicAuthRequest(request, "/auth/reset-password", {
    token,
    newPassword: body?.newPassword,
  });

  if (response.ok) {
    response.cookies.set(RESET_TOKEN_COOKIE, "", resetTokenCookieOptions(0));
  }

  return response;
}
