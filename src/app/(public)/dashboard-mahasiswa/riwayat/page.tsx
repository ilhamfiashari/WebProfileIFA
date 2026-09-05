import { getCurrentUser } from "@/lib/userSession";
import { getMyBookings, getMyDocuments, getMyThesisProgress } from "@/utils/api";
import { DokumenList } from "./DokumenList";
import { ThesisProgressForm } from "./ThesisProgressForm";
import { ThesisProgressList } from "./ThesisProgressList";

export default async function RiwayatBimbinganPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [progress, bookings, documents] = await Promise.all([
    getMyThesisProgress(user.email),
    getMyBookings(user.email),
    getMyDocuments(user.email),
  ]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const usedDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));
  const availableBookings = bookings
    .filter((booking) => !usedDates.has(booking.date) && booking.date >= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((booking) => ({ date: booking.date, startTime: booking.startTime, endTime: booking.endTime }));
  const bookedDates = bookings.map((booking) => booking.date);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">Riwayat Bimbingan</h1>
        <p className="text-sm text-muted-foreground">
          Daftar seluruh aktivitas bimbingan yang telah dicatat.
        </p>
      </div>

      <ThesisProgressForm availableBookings={availableBookings} />

      <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
        <h2 className="font-heading text-lg text-foreground">Riwayat</h2>
        <ThesisProgressList items={progress} bookedDates={bookedDates} />
      </div>

      <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
        <h2 className="font-heading text-lg text-foreground">Dokumen TA</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Dokumen yang ditambahkan lewat form "Catat progress baru" di atas.
        </p>
        <DokumenList items={documents} />
      </div>
    </div>
  );
}
