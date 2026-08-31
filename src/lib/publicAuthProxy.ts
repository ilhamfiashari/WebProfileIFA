import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { isTrustedMutation } from "./sameOrigin";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function proxyPublicAuthRequest(
  request: NextRequest,
  backendPath: string,
  bodyOverride?: unknown,
) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = bodyOverride ?? (await request.json().catch(() => null));
  if (!body) {
    return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
  }

  try {
    const response = await fetch(`${API_URL}${backendPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(request.headers.get("x-real-ip")
          ? { "X-Forwarded-For": request.headers.get("x-real-ip") as string }
          : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });

    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`Public auth proxy request to ${backendPath} failed:`, error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
