import { redirect } from "next/navigation";

// Superseded by the "Dashboard Mahasiswa" shell (profile -> /dashboard-mahasiswa/profil,
// progress notes -> /dashboard-mahasiswa/riwayat). Kept as a redirect so old
// links/bookmarks to this URL keep working.
export default function BimbinganSayaRedirect() {
  redirect("/dashboard-mahasiswa");
}
