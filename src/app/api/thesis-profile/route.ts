import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Lets a student edit their own name, proposed thesis title, and phone
// number. Every other field (NIM, email, scheme, status, milestones) stays
// admin-only — see UpdateMyThesisProfileDto on the backend for the
// enforced allow-list.
export async function PATCH(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengubah profil." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Data tidak valid." }, { status: 400 });
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ ...body, email: user.email }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis profile update proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
