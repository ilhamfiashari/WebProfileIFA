import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Public comment submission: the caller only needs a valid site-user
// session. authorEmail/authorName/authorPicture are always the session's
// own verified values — never whatever the client sent — so a comment can
// only ever be filed under the commenter's own identity. Same trust model
// as /api/feedback-reports.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Google untuk berkomentar." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  const postId = body?.postId;
  const content = body?.content;
  const parentId = body?.parentId;
  if (typeof postId !== "string" || typeof content !== "string") {
    return NextResponse.json({ message: "postId dan content wajib diisi." }, { status: 400 });
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({
        postId,
        content,
        parentId: typeof parentId === "string" ? parentId : undefined,
        authorEmail: user.email,
        authorName: user.name,
        authorPicture: user.picture,
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Comment submission proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
