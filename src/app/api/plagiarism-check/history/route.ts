import { clientIpHeaders } from "@/lib/clientIp";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Same trust model as /api/plagiarism-check/file: the session's own email
// is forwarded and the backend scopes the list to it.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan Gmail." }, { status: 401 });
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/plagiarism-checks/me/history?email=${encodeURIComponent(user.email)}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Plagiarism check history proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
