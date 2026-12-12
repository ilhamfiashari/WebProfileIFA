import { isValidId, userAccountRoute } from "@/lib/userAccountRoute";
import { type NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isValidId(id)) {
    return NextResponse.json({ message: "Sesi tidak ditemukan." }, { status: 404 });
  }
  return userAccountRoute(request, {
    method: "DELETE",
    path: `/sessions/${encodeURIComponent(id)}`,
    session: "active",
    invalidatesSessions: true,
  });
}
