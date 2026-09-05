import {
  getThesisStudentAny,
  listThesisDocumentsForAdmin,
  listThesisProgressForAdmin,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProgressReviewTable } from "./ProgressReviewTable";
import { StudentNotesCard } from "./StudentNotesCard";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

const CHAPTERS = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  "Bab IV - Hasil dan Pembahasan",
  "Bab V - Penutup",
];

function computePhase(documents: { category: string }[]) {
  let phase: string | null = null;
  let percent = 0;
  documents.forEach((document) => {
    const index = CHAPTERS.indexOf(document.category);
    if (index === -1) return;
    const weight = (index + 1) * 20;
    if (weight > percent) {
      percent = weight;
      phase = document.category;
    }
  });
  return { phase, percent };
}

export default async function ThesisStudentRiwayatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [student, progress, documents] = await Promise.all([
    getThesisStudentAny(token, id),
    listThesisProgressForAdmin(token, id),
    listThesisDocumentsForAdmin(token, id),
  ]);
  if (!student) notFound();

  const { phase, percent } = computePhase(documents);
  const chapterIndex = phase ? CHAPTERS.indexOf(phase) + 1 : 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/admin-ifa/bimbingan/${id}/edit`}
          className="text-sm text-brand-500 hover:text-brand-600"
        >
          ← Kembali ke profil mahasiswa
        </Link>
        <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
          Riwayat & Dokumen · {student.name || student.nim}
        </h1>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-gray-500">Posisi progress saat ini</p>
            <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90">
              {phase ? `${phase} (Bab ${chapterIndex} dari ${CHAPTERS.length})` : "Belum ada dokumen"}
            </p>
            <p className="mt-1 text-sm text-gray-500">{progress.length}x bimbingan tercatat</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <p className="text-2xl font-bold text-brand-500">{percent}%</p>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-gray-100 dark:bg-white/5">
              <div
                className={`h-full rounded-full ${percent >= 100 ? "bg-success-500" : "bg-brand-500"}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <StudentNotesCard studentId={student.id} notes={student.notes} />

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          Riwayat Bimbingan
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Beri status dan catatan untuk setiap entri progress yang dikirim mahasiswa.
        </p>
        <ProgressReviewTable items={progress} />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">Dokumen TA</h2>
        {documents.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">Belum ada dokumen diunggah.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {documents.map((document) => (
              <li
                key={document.id}
                className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
                  {document.category}
                </p>
                {document.title && <p className="mt-1 text-gray-800 dark:text-white/90">{document.title}</p>}
                <a
                  href={document.driveLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block font-medium text-brand-500 hover:underline"
                >
                  Buka di Google Drive
                </a>
                <p className="mt-1 text-xs text-gray-500">{formatDate(document.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
