import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import {
  getThesisStudentAny,
  listRevisionRequestsForAdmin,
  listStudentBookingsForAdmin,
  listThesisDocumentsForAdmin,
  listThesisProgressForAdmin,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DocumentReviewList } from "./DocumentReviewList";
import { LateFillCard } from "./LateFillCard";
import { ProgressReviewTable } from "./ProgressReviewTable";
import { RevisionRequestsCard } from "./RevisionRequestsCard";
import { StudentNotesCard } from "./StudentNotesCard";

const CHAPTERS = [
  msg("Bab I - Pendahuluan"),
  msg("Bab II - Tinjauan Pustaka"),
  msg("Bab III - Metodologi"),
  msg("Bab IV - Hasil dan Pembahasan"),
  msg("Bab V - Penutup"),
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
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [student, progress, documents, bookings, revisions] = await Promise.all([
    getThesisStudentAny(token, id),
    listThesisProgressForAdmin(token, id),
    listThesisDocumentsForAdmin(token, id),
    listStudentBookingsForAdmin(token, id),
    listRevisionRequestsForAdmin(token, id),
  ]);
  if (!student) notFound();

  // Only the bookings the dosen may need to act on: auto-cancelled ones, with
  // any late-fill grant (open or lapsed) shown for the record.
  const missedBookings = bookings.filter((booking) =>
    ["no_show", "late_open", "late_expired"].includes(booking.state),
  );

  const { phase, percent } = computePhase(documents);
  const chapterIndex = phase ? CHAPTERS.indexOf(phase) + 1 : 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/admin-ifa/bimbingan/${id}/edit`}
          className="text-sm text-brand-500 hover:text-brand-600"
        >
          {t("← Kembali ke profil mahasiswa")}
        </Link>
        <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Riwayat & Dokumen · {name}", { name: student.name || student.nim })}
        </h1>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-gray-500">{t("Posisi progress saat ini")}</p>
            <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90">
              {phase
                ? t("{phase} (Bab {chapterIndex} dari {length})", {
                    phase,
                    chapterIndex,
                    length: CHAPTERS.length,
                  })
                : t("Belum ada dokumen")}
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {t("{count}x bimbingan tercatat", { count: progress.length })}
            </p>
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

      {missedBookings.length > 0 && (
        <LateFillCard studentName={student.name || student.nim} bookings={missedBookings} />
      )}

      <RevisionRequestsCard studentName={student.name || student.nim} requests={revisions} />

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {t("Riwayat Bimbingan")}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          {t("Beri status dan catatan untuk setiap entri progress yang dikirim mahasiswa.")}
        </p>
        <ProgressReviewTable
          items={progress}
          studentName={student.name || student.nim}
          studentFinished={student.status === "Selesai"}
        />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {t("Dokumen TA")}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          {t("Beri status dan catatan untuk setiap dokumen yang diunggah mahasiswa.")}
        </p>
        <DocumentReviewList items={documents} />
      </div>
    </div>
  );
}
