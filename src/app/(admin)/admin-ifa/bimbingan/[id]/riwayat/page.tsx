import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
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

// Mirrors the backend rule (computeStudentInsight): a chapter only counts once
// the riwayat session it was submitted with is approved and was not cancelled.
// A student with no riwayat, or whose session the dosen cancelled, has no
// progress, however many documents they uploaded. Each approved chapter is
// worth 20% on its own.
function computePhase(
  documents: { category: string; thesisProgressId?: string | null }[],
  progress: { id: string; status: string; cancelledAt?: string | null }[],
) {
  const countedIds = new Set(
    progress
      .filter((entry) => entry.status === "Disetujui" && !entry.cancelledAt)
      .map((entry) => entry.id),
  );
  let phase: string | null = null;
  let highest = 0;
  const approved = new Set<string>();
  documents.forEach((document) => {
    if (!document.thesisProgressId || !countedIds.has(document.thesisProgressId)) return;
    const index = CHAPTERS.indexOf(document.category);
    if (index === -1) return;
    approved.add(document.category);
    if (index + 1 > highest) {
      highest = index + 1;
      phase = document.category;
    }
  });
  return { phase, percent: Math.min(100, approved.size * 20) };
}

export default async function ThesisStudentRiwayatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { t } = await getT();
  const { id } = await params;
  // Opened from a list: go back to that list, not to the student's profile.
  const { from } = await searchParams;
  const back =
    from === "ringkasan"
      ? { href: "/admin-ifa/bimbingan", label: t("← Kembali ke ringkasan") }
      : from === "mahasiswa"
        ? { href: "/admin-ifa/bimbingan/mahasiswa", label: t("← Kembali ke daftar mahasiswa") }
        : { href: `/admin-ifa/bimbingan/${id}/edit`, label: t("← Kembali ke profil mahasiswa") };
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

  const { phase, percent } = computePhase(documents, progress);
  const chapterIndex = phase ? CHAPTERS.indexOf(phase) + 1 : 0;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Riwayat & Dokumen · {name}", { name: student.name || student.nim })}</>}
      />
      <div>
        <Link href={back.href} className="text-sm text-brand-500 hover:text-brand-600">
          {back.label}
        </Link>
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
              {t("{count}x bimbingan tercatat", {
                count: progress.filter((entry) => !entry.cancelledAt).length,
              })}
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
