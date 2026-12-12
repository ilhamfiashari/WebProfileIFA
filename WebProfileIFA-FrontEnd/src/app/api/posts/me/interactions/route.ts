import { clientIpHeaders } from "@/lib/clientIp";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { loggedIn: false, bookmarkedSlugs: [], likedSlugs: [], subscribed: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/posts/me/interactions`, {
      headers: { ...clientIpHeaders(request) },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Post interactions proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  if (!res.ok) {
    return NextResponse.json(
      { loggedIn: true, bookmarkedSlugs: [], likedSlugs: [], subscribed: false },
      { status: res.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = (await res.json()) as {
    bookmarkedSlugs: string[];
    likedSlugs: string[];
    subscribed: boolean;
  };
  return NextResponse.json(
    { loggedIn: true, ...data },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
