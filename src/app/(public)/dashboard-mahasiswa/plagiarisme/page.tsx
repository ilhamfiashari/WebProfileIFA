import { getCurrentUser } from "@/lib/userSession";
import { getMyPlagiarismCheck } from "@/utils/api";
import { PlagiarismCheckForm } from "./PlagiarismCheckForm";

export default async function PlagiarismeCheckPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const existing = await getMyPlagiarismCheck(user.email);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">Ajukan Cek Plagiarisme</h1>
        <p className="text-sm text-muted-foreground">
          Ajukan pengecekan Turnitin untuk sidang akhir kamu. Lengkapi data di bawah, dosen
          pembimbing akan meninjau dan mengirimkan hasilnya lewat email.
        </p>
      </div>

      <PlagiarismCheckForm existing={existing} />
    </div>
  );
}
