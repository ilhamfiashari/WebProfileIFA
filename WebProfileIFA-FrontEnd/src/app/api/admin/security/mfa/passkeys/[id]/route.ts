import { proxyAdminRequest } from "@/lib/adminProxy";
import { type NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

// The id is interpolated into a backend URL path, so it must look like one of
// our own ids and can never carry "../" or a query string.
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return NextResponse.json({ message: "Passkey not found." }, { status: 404 });
  }
  return proxyAdminRequest(request, `/admin-security/mfa/passkeys/${encodeURIComponent(id)}`);
}
