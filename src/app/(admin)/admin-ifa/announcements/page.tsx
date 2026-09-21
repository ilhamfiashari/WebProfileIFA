import { getAdminToken } from "@/lib/adminAuth";
import { listAllThesisStudents, listAnnouncements } from "@/lib/adminApi";
import { AnnouncementComposer } from "./AnnouncementComposer";
import { AnnouncementHistory } from "./AnnouncementHistory";

export default async function AdminAnnouncementsPage() {
  const token = await getAdminToken();
  const [students, announcements] = await Promise.all([
    listAllThesisStudents(token!),
    listAnnouncements(token!),
  ]);

  // Finished students can no longer sign in, so they aren't offered.
  const active = students
    .filter((student) => student.status !== "Selesai")
    .map((student) => ({
      id: student.id,
      nim: student.nim,
      name: student.name,
      hasEmail: Boolean(student.email),
    }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Pengumuman</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Kirim informasi ke mahasiswa bimbingan lewat email. Pengumuman juga muncul di lonceng
          notifikasi dan halaman utama Dashboard Mahasiswa mereka.
        </p>
      </div>
      <AnnouncementComposer students={active} />
      <AnnouncementHistory announcements={announcements} />
    </div>
  );
}
