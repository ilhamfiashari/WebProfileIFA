import { canDownloadMaterials, getCurrentUser, isSuperAdminEmail } from "@/lib/userSession";
import { getMyThesisProfile } from "@/utils/api";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  // "Dashboard Mahasiswa" only makes sense for an email actually registered
  // as a bimbingan student — an admin or unrelated Google account logging
  // in here (e.g. firman.ashari@if.itera.ac.id) shouldn't see that menu.
  const { profile } = await getMyThesisProfile(user.email);

  return NextResponse.json({
    user: {
      email: user.email,
      name: user.name,
      picture: user.picture,
      canDownloadMaterials: await canDownloadMaterials(user),
      isThesisStudent: profile !== null,
      // Only the site owner's own account gets the admin shortcut. The link
      // itself is still guarded server-side by the admin session cookie, so
      // this flag only decides whether the menu is worth showing.
      isSiteOwner: isSuperAdminEmail(user.email),
    },
  });
}
