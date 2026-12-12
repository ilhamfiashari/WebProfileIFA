import { CheckCircle2, XCircle } from "lucide-react";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Verification = {
  valid: true;
  issuedAt: string;
  type: "proposal" | "sidang";
  student: { name: string; nim: string; thesisTitle: string };
  snapshotHash: string;
};

const TYPE_LABEL: Record<Verification["type"], string> = {
  proposal: "Surat Persetujuan Seminar Proposal",
  sidang: "Surat Persetujuan Sidang Akhir",
};

export default async function ApprovalLetterVerificationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  let verification: Verification | null = null;
  try {
    const response = await fetch(
      `${API_URL}/thesis-students/approval-letters/verify/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    if (response.ok) verification = (await response.json()) as Verification;
  } catch {
    verification = null;
  }
  if (!verification) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center px-6">
        <section className="w-full rounded-2xl border border-red-200 bg-red-50 p-7 text-center">
          <XCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 text-xl font-bold text-red-900">Dokumen tidak valid</h1>
          <p className="mt-2 text-sm text-red-800">
            QR code tidak ditemukan atau tautannya sudah tidak berlaku.
          </p>
        </section>
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center px-6">
      <section className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 p-7">
        <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        <p className="mt-3 text-sm font-semibold text-emerald-700">TERVALIDASI</p>
        <h1 className="mt-1 text-xl font-bold text-emerald-950">
          {TYPE_LABEL[verification.type]}
        </h1>
        <dl className="mt-5 grid gap-3 text-sm text-emerald-950">
          <div>
            <dt className="text-xs text-emerald-700">Mahasiswa</dt>
            <dd className="font-semibold">{verification.student.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-emerald-700">NIM</dt>
            <dd className="font-semibold">{verification.student.nim}</dd>
          </div>
          <div>
            <dt className="text-xs text-emerald-700">Judul TA</dt>
            <dd>{verification.student.thesisTitle}</dd>
          </div>
          <div>
            <dt className="text-xs text-emerald-700">Diterbitkan</dt>
            <dd>
              {new Intl.DateTimeFormat("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              }).format(new Date(verification.issuedAt))}
            </dd>
          </div>
        </dl>
        <p className="mt-6 text-xs text-emerald-700">
          Data pada halaman ini berasal dari snapshot saat dokumen ini diterbitkan.
        </p>
      </section>
    </main>
  );
}
