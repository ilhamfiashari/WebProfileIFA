import { proxyAdminRequest } from "@/lib/adminProxy";
import { type NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ bookingId: string }> };

// Interpolated into a backend URL path, so it must look like one of our own ids.
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export async function POST(request: NextRequest, { params }: Params) {
  const { bookingId } = await params;
  if (!ID_PATTERN.test(bookingId)) {
    return NextResponse.json({ message: "Booking tidak ditemukan." }, { status: 404 });
  }
  return proxyAdminRequest(
    request,
    `/thesis-students/bookings/${encodeURIComponent(bookingId)}/late-fill`,
  );
}
