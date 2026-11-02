import { intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import type { SeatMode } from "@/lib/bimbingan-mode";
import { getBookingInvite } from "@/utils/api";
import { AlertTriangle, CalendarClock, Clock, Layers, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import { RespondInviteButtons } from "./RespondInviteButtons";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Undangan Sesi Bimbingan"), robots: { index: false, follow: false } };
}

const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  sync_luring: msg("Sync Luring"),
  async: msg("Async"),
};

type PageProps = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ action?: string }>;
};

// Public, token-secured page — no Google login involved (see
// getBookingInvite / the respond BFF route). Reading the invite here is a
// plain GET with no side effects, so simply opening the emailed link is
// always safe; only clicking a button below ever changes anything.
export default async function BookingInvitePage({ params, searchParams }: PageProps) {
  const { t, locale } = await getT();
  const { token } = await params;
  const { action } = await searchParams;
  const suggestedAction = action === "decline" ? "decline" : action === "accept" ? "accept" : null;
  const { invite, error } = await getBookingInvite(token);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-border bg-background p-6 shadow-sm">
        {!invite ? (
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="font-heading text-lg text-foreground">
                {t("Undangan Tidak Ditemukan")}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(error || "Undangan tidak ditemukan atau sudah kedaluwarsa.")}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                <Users className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="font-heading text-lg text-foreground">
                  {t("Undangan Sesi Bimbingan")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t("{name} mengundangmu untuk bergabung ke jadwal bimbingannya sebagai rekan satu tim Capstone.", { name: invite.inviterName })}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm">
              <p className="flex items-center gap-2 text-foreground">
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
                {new Intl.DateTimeFormat(intlTag(locale), {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                }).format(new Date(`${invite.date}T00:00:00Z`))}
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <Clock className="h-4 w-4 text-muted-foreground" />
                {invite.startTime} - {invite.endTime}
              </p>
              {invite.location && (
                <p className="flex items-center gap-2 text-foreground">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  {invite.location}
                </p>
              )}
              {/* On a hybrid session the teammate takes the host's kind of seat. */}
              {invite.bimbinganMode === "hybrid" && invite.seatMode && (
                <p className="flex items-center gap-2 text-foreground">
                  <Layers className="h-4 w-4 text-muted-foreground" />
                  {t("Kamu akan ikut sebagai {mode} (sesi Hybrid).", {
                    mode: t(SEAT_MODE_LABELS[invite.seatMode]),
                  })}
                </p>
              )}
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              {t(
                "Menyetujui akan memakai satu kuota jadwal ini, sama seperti mendaftar langsung — kalau kuotanya sudah penuh, persetujuan bisa jadi tidak berhasil.",
              )}
            </p>

            <div className="mt-5">
              {invite.status === "Pending" ? (
                <RespondInviteButtons token={token} suggestedAction={suggestedAction} />
              ) : invite.status === "Accepted" ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {t("Kamu sudah menyetujui undangan ini sebelumnya.")}
                </p>
              ) : (
                <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  {t("Kamu sudah menolak undangan ini sebelumnya.")}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
