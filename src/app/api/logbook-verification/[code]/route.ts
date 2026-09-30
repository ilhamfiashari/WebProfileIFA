import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
type Params = { params: Promise<{ code: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { code } = await params;
  try {
    const upstream = await fetch(`${API_URL}/thesis-students/logbooks/verify/${encodeURIComponent(code)}`, { cache: "no-store" });
    return new NextResponse(await upstream.text(), { status: upstream.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}
