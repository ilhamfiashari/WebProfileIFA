import {
  RESET_TOKEN_COOKIE,
  RESET_TOKEN_PATTERN,
  resetTokenCookieOptions,
} from "@/lib/resetTokenCookie";
import { type NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  const valid = RESET_TOKEN_PATTERN.test(token);
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: "/reset-password",
      "Cache-Control": "no-store",
    },
  });

  response.cookies.set(
    RESET_TOKEN_COOKIE,
    valid ? token : "",
    resetTokenCookieOptions(valid ? 30 * 60 : 0),
  );

  return response;
}
