import { clientIpHeaders } from "@/lib/clientIp";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Client-side notification bell needs a same-origin GET it can poll — the
// server-component pages fetch thesis data directly, but a "use client"
// component can't, so this proxies with the session's own verified email.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ count: 0, items: [] });
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/thesis-students/me/notifications?email=${encodeURIComponent(user.email)}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Thesis notifications proxy failed:", error);
    return NextResponse.json({ count: 0, items: [] });
  }

  if (!res.ok) {
    return NextResponse.json({ count: 0, items: [] });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: 200,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
