import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

function getClientIp(request: NextRequest) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .at(-1);
}

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload.path !== "string") {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  try {
    const clientIp = getClientIp(request);
    const response = await fetch(`${API_URL}/visitors/track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
        ...(request.headers.get("user-agent")
          ? { "User-Agent": request.headers.get("user-agent")! }
          : {}),
      },
      body: JSON.stringify({
        path: payload.path,
        referrer: typeof payload.referrer === "string" ? payload.referrer : undefined,
      }),
      cache: "no-store",
    });
    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") || "application/json" },
    });
  } catch (error) {
    console.error("Visitor tracking request failed:", error);
    return NextResponse.json({ message: "Tracking unavailable" }, { status: 503 });
  }
}
