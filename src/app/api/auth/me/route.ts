import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({
    user: {
      email: user.email,
      name: user.name,
      picture: user.picture,
      canDownloadMaterials: canDownloadMaterials(user),
    },
  });
}
