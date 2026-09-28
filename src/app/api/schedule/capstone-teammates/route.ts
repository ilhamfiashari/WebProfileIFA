import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Read-only, for the "invite a teammate" picker on the self-booking dialog.
// The backend already returns an empty list for a non-Capstone/unregistered
// caller, so this route just passes that straight through.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan akun kampus." }, { status: 401 });
  }

  let res: Response;
  try {
    res = await serviceFetch(
      user.email,
      `${API_URL}/thesis-students/me/capstone-teammates?email=${encodeURIComponent(user.email)}`,
      { cache: "no-store" },
    );
  } catch (error) {
    console.error("Capstone teammates proxy failed:", error);
    return NextResponse.json({ message: "Tidak bisa menghubungi server." }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
