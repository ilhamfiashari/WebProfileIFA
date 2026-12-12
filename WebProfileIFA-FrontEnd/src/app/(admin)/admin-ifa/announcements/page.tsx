import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listAllThesisBookings, listAllThesisStudents, listAnnouncements } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { AnnouncementHistory } from "./AnnouncementHistory";
import { AnnouncementWorkspace } from "./AnnouncementWorkspace";

export default async function AdminAnnouncementsPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const [students, announcements, bookings] = await Promise.all([
    listAllThesisStudents(token!),
    listAnnouncements(token!),
    listAllThesisBookings(token!),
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

  const schedule = bookings.map((booking) => ({
    studentId: booking.studentId,
    date: booking.date,
    startTime: booking.startTime,
    endTime: booking.endTime,
  }));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Pengumuman")}</>}
        description={
          <>
            {t(
              "Kirim informasi ke mahasiswa bimbingan lewat email. Pengumuman juga muncul di lonceng notifikasi dan halaman utama Dashboard Mahasiswa mereka.",
            )}
          </>
        }
      />
      <AnnouncementWorkspace
        students={active}
        schedule={schedule}
        recent={announcements.slice(0, 4)}
      />
      <AnnouncementHistory announcements={announcements} />
    </div>
  );
}
