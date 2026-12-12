import { LOCALES, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "@/i18n/config";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { callUserAccount } from "@/lib/userAccountApi";
import { getCurrentSession } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Switches the interface language. The cookie is what pages render from; when
 * the visitor is a signed-in student the choice is also saved on their account,
 * because their emails and notifications are built server-side from it.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const locale = body?.locale as Locale | undefined;
  if (typeof locale !== "string" || !LOCALES.includes(locale)) {
    return NextResponse.json({ message: "Invalid language." }, { status: 400 });
  }

  // Best-effort: a visitor who isn't a registered student (or isn't signed in)
  // just gets the cookie.
  const session = await getCurrentSession();
  if (session) {
    await callUserAccount("/preferences", {
      method: "PATCH",
      identity: { email: session.user.email, sid: session.sid },
      body: { locale },
      request,
    });
  }

  const response = NextResponse.json({ locale });
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
