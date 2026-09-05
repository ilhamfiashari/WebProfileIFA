import { getCurrentUser } from "@/lib/userSession";
import { getMyThesisProfile } from "@/utils/api";
import { ProfilForm } from "./ProfilForm";

export default async function ProfilPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const { profile } = await getMyThesisProfile(user.email);
  if (!profile) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">Profil</h1>
        <p className="text-sm text-muted-foreground">
          Nama dan judul TA bisa diubah sendiri. Field lain dikelola dosen pembimbing.
        </p>
      </div>

      <ProfilForm profile={profile} email={user.email} />
    </div>
  );
}
