import { clientIpHeaders } from "@/lib/clientIp";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

/** Whether the chat composer's AI-vs-search-only toggle has anything to
 * offer right now — never a reason why, just a yes/no. */
export async function GET(request: NextRequest) {
  if (!PERWALIAN_OPEN) {
    return NextResponse.json({ aiAvailable: false });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ aiAvailable: false });
  }
  try {
    const res = await serviceFetch(user.email, `${API_URL}/perwalian-chatbot/mode`, {
      headers: clientIpHeaders(request),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  } catch (error) {
    console.error("Perwalian mode proxy failed:", error);
    // A failed check just hides the toggle (defaults to whatever the
    // backend does on its own) rather than blocking the chat entirely.
    return NextResponse.json({ aiAvailable: false });
  }
}
