import type { Metadata } from "next";
import Link from "next/link";

import { getT } from "@/i18n/server";
import {
  formatManagedReleaseAt,
  getManagedSoftwareSecurityMeetings,
  isManagedMeetingReleased,
} from "@/lib/managed-software-security";
import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import { AnimatedSection } from "../../../_components/common/animated-section";
import { ClientPageWrapper } from "../../../_components/common/client-page-wrapper";
import { DownloadRestrictedDialog } from "../../../_components/common/download-restricted-dialog";
import { EnrolKeyDialog } from "../../../_components/common/enrol-key-dialog";
import { Icons } from "../../../_components/common/icons";
import { MaterialUnavailableDialog } from "../../../_components/common/material-unavailable-dialog";
import { buttonVariants } from "../../../_components/ui/button";
import { cn } from "../../../_lib/utils";

const ENROL_KEY = "SS-IFA-G26";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Materi Keamanan dalam Perangkat Lunak"),
    description: t(
      "Rencana materi Keamanan dalam Perangkat Lunak untuk 16 pertemuan, lengkap dengan slide dan deskripsi tiap pertemuan.",
    ),
  };
}

// Reads the visitor's session to decide whether to show the enrol key, so
// this page can no longer be statically generated/ISR'd — Next.js renders
// it dynamically per-request once a dynamic function (getCurrentUser) is used.

export default async function SoftwareSecurityCoursePage() {
  const { t, locale } = await getT();
  const [meetings, user] = await Promise.all([
    getManagedSoftwareSecurityMeetings(),
    getCurrentUser(),
  ]);
  const entitled = await canDownloadMaterials(user);
  const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(
    "/courses/keamanan-dalam-perangkat-lunak",
  )}`;
  return (
    <ClientPageWrapper>
      <DownloadRestrictedDialog loginHref={loginHref} email={user?.email} />
      <MaterialUnavailableDialog backHref="/courses" />
      <main className="teaching-history-page mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label={t("Breadcrumb")} className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link href="/" className="transition-colors hover:text-foreground">
                {t("Home")}
              </Link>
            </li>
            <li aria-hidden="true">
              <Icons.chevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link href="/courses" className="transition-colors hover:text-foreground">
                {t("Teaching History")}
              </Link>
            </li>
            <li aria-hidden="true">
              <Icons.chevronRight className="h-3.5 w-3.5" />
            </li>
            <li className="font-medium text-foreground" aria-current="page">
              {t("Keamanan dalam Perangkat Lunak")}
            </li>
          </ol>
        </nav>

        <AnimatedSection direction="up">
          <header className="overflow-hidden rounded-3xl border border-primary/20 bg-linear-to-br from-primary/15 via-background to-background p-6 sm:p-10">
            <div className="mb-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                {t("MK Wajib")}
              </span>
              <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-semibold text-muted-foreground">
                {t("16 Pertemuan")}
              </span>
              <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-semibold text-muted-foreground">
                {t("Slide & Deskripsi")}
              </span>
            </div>
            <h1 className="max-w-4xl font-heading text-3xl leading-tight sm:text-5xl">
              {t("Keamanan dalam Perangkat Lunak")}
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t(
                "Rangkaian pembelajaran profesional dari fondasi secure software development hingga pengujian, DevSecOps, vulnerability management, dan evaluasi keamanan end-to-end.",
              )}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="/courses/keamanan-dalam-perangkat-lunak/download"
                className={cn(buttonVariants({ size: "lg" }), "gap-2 rounded-xl")}
              >
                <Icons.download className="h-4 w-4" />
                {t("Unduh Deskripsi 16 Pertemuan")}
              </a>
              {entitled ? (
                <EnrolKeyDialog enrolKey={ENROL_KEY} />
              ) : (
                <a
                  href={loginHref}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-auto gap-2 rounded-xl whitespace-normal text-center",
                  )}
                >
                  <Icons.key className="h-4 w-4 shrink-0" />
                  {user ? t("Ganti Akun untuk Melihat Enrol Key") : t("Lihat Enrol Key LMS")}
                </a>
              )}
              <a
                href="https://kuliah2.itera.ac.id/course/view.php?id=951"
                target="_blank"
                rel="noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "gap-2 rounded-xl",
                )}
              >
                <Icons.externalLink className="h-4 w-4" />
                {t("Join LMS")}
              </a>
              <Link
                href="/courses"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "gap-2 rounded-xl",
                )}
              >
                <Icons.chevronLeft className="h-4 w-4" />
                {t("Kembali")}
              </Link>
            </div>
            {!entitled && (
              <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
                <Icons.user className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {user
                  ? t(
                      "Akun {email} tidak memiliki akses. Gunakan akun @if.itera.ac.id atau @student.itera.ac.id.",
                      { email: user.email },
                    )
                  : t(
                      "Deskripsi lengkap dan enrol key LMS hanya dapat diakses dengan akun @if.itera.ac.id atau @student.itera.ac.id.",
                    )}
              </p>
            )}
          </header>
        </AnimatedSection>

        <section className="mt-12" aria-labelledby="meeting-list-title">
          <div className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              {t("Course Plan")}
            </p>
            <h2 id="meeting-list-title" className="mt-1 font-heading text-2xl sm:text-3xl">
              {t("Materi Pertemuan 1–16")}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {t(
                "Setiap pertemuan memiliki capaian, materi inti, aktivitas, luaran, asesmen, dan referensi resmi.",
              )}
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {meetings.map((meeting) => {
              const released = isManagedMeetingReleased(meeting);
              const downloadPath = `/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}/download`;
              // Sending an unauthenticated visitor straight to the login
              // endpoint keeps this navigation relative to the current
              // origin. It also avoids a route-handler redirect to an
              // absolute localhost URL, which browsers configured to upgrade
              // redirects to HTTPS reject while `next dev` serves HTTP.
              const downloadHref = entitled
                ? downloadPath
                : `/api/auth/google/login?redirect_to=${encodeURIComponent(downloadPath)}`;

              return (
                <article
                  key={meeting.number}
                  className="flex h-full flex-col rounded-2xl border border-border bg-background p-5 transition-colors hover:border-primary/40 sm:p-6"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-heading text-lg text-primary">
                      {String(meeting.number).padStart(2, "0")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                          {meeting.phase}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            released
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Icons.clock className="h-3 w-3" />
                          {released
                            ? t("Terbuka")
                            : t("Terkunci · {date}", {
                                date: formatManagedReleaseAt(meeting, locale),
                              })}
                        </span>
                      </div>
                      <h3 className="mt-1 text-lg font-bold leading-snug text-foreground">
                        {meeting.title}
                      </h3>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    {meeting.overview}
                  </p>

                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    <Link
                      href={`/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}`}
                      className={cn(buttonVariants({ size: "sm" }), "gap-2 rounded-lg")}
                    >
                      <Icons.externalLink className="h-4 w-4" />
                      {t("Pratinjau Deskripsi")}
                    </Link>
                    <a
                      href={downloadHref}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "gap-2 rounded-lg",
                      )}
                    >
                      <Icons.download className="h-4 w-4" />
                      {t("Unduh Pratinjau")}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </ClientPageWrapper>
  );
}
