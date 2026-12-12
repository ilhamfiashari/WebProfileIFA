import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk menghapus dokumen." },
      { status: 401 },
    );
  }

  const { id } = await params;
  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/thesis-students/me/documents/${encodeURIComponent(id)}?email=${encodeURIComponent(user.email)}`,
      { method: "DELETE", headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Thesis document delete proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
