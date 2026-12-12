import { constants, access } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  softwareSecurityReferences,
  softwareSecurityTextbook,
} from "@/data/software-security-course";
import { getT } from "@/i18n/server";
import {
  formatManagedReleaseAt,
  getManagedSoftwareSecurityMeetings,
  isManagedMeetingReleased,
} from "@/lib/managed-software-security";
import { canBypassReleaseGate, canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import { ClientPageWrapper } from "../../../../../_components/common/client-page-wrapper";
import { DownloadRestrictedDialog } from "../../../../../_components/common/download-restricted-dialog";
import { Icons } from "../../../../../_components/common/icons";
import { MaterialFileLink } from "../../../../../_components/common/material-file-link";
import { MaterialUnavailableDialog } from "../../../../../_components/common/material-unavailable-dialog";
import { buttonVariants } from "../../../../../_components/ui/button";
import { cn } from "../../../../../_lib/utils";

type MeetingPageProps = {
  params: Promise<{ meeting: string }>;
};

// This page reads the visitor's session (via getCurrentUser) to decide what to
// show, so it can no longer be a statically generated/ISR'd page — Next.js
// renders it dynamically per-request once a dynamic function is used.

export function generateStaticParams() {
  return Array.from({ length: 16 }, (_, index) => ({ meeting: String(index + 1) }));
}

export async function generateMetadata({ params }: MeetingPageProps): Promise<Metadata> {
  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  const { t } = await getT();
  if (!meeting) return { title: t("Materi Tidak Ditemukan") };

  return {
    title: t("Pertemuan {n}: {title}", { n: meeting.number, title: meeting.title }),
    description: meeting.overview,
  };
}

export default async function SoftwareSecurityMeetingPage({ params }: MeetingPageProps) {
  const { t, locale } = await getT();
  const { meeting: meetingParam } = await params;
  const meetings = await getManagedSoftwareSecurityMeetings();
  const meeting = meetings.find((item) => item.number === Number(meetingParam));

  if (!meeting) notFound();

  const meetingIndex = meetings.findIndex((item) => item.number === meeting.number);
  const previousMeeting = meetingIndex > 0 ? meetings[meetingIndex - 1] : undefined;
  const nextMeeting = meetingIndex < meetings.length - 1 ? meetings[meetingIndex + 1] : undefined;

  const user = await getCurrentUser();
  const entitled = await canDownloadMaterials(user);
  const released = isManagedMeetingReleased(meeting) || canBypassReleaseGate(user);
  const slideAvailable = released && (await slideFileExists(meeting.number));
  const releaseLabel = formatManagedReleaseAt(meeting, locale);
  const currentPath = `/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}`;
  const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(currentPath)}`;

  return (
    <ClientPageWrapper>
      <DownloadRestrictedDialog loginHref={loginHref} email={user?.email} />
      <MaterialUnavailableDialog backHref="/courses/keamanan-dalam-perangkat-lunak" />
      <main className="teaching-history-page mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label={t("Breadcrumb")} className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link href="/courses" className="transition-colors hover:text-foreground">
                {t("Teaching History")}
              </Link>
            </li>
            <li aria-hidden="true">
              <Icons.chevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link
                href="/courses/keamanan-dalam-perangkat-lunak"
                className="transition-colors hover:text-foreground"
              >
                {t("Keamanan dalam Perangkat Lunak")}
              </Link>
            </li>
            <li aria-hidden="true">
              <Icons.chevronRight className="h-3.5 w-3.5" />
            </li>
            <li className="font-medium text-foreground" aria-current="page">
              {t("Pertemuan {n}", { n: meeting.number })}
            </li>
          </ol>
        </nav>

        <article>
          <header className="rounded-3xl border border-primary/20 bg-linear-to-br from-primary/15 via-background to-background p-6 sm:p-10">
            <div className="mb-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                {t("Pertemuan {n}", { n: meeting.number })}
              </span>
              <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-semibold text-muted-foreground">
                {meeting.phase}
              </span>
              <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-semibold text-muted-foreground">
                {t("Deskripsi Pertemuan")}
              </span>
            </div>
            <h1 className="font-heading text-3xl leading-tight sm:text-5xl">{meeting.title}</h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              {meeting.overview}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={`/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}/download`}
                className={cn(buttonVariants({ size: "lg" }), "gap-2 rounded-xl")}
              >
                <Icons.download className="h-4 w-4" />
                {t("Unduh Deskripsi Pertemuan")}
              </a>
              {!entitled ? (
                <a
                  href={loginHref}
                  className={cn(
                    buttonVariants({ size: "lg", variant: "outline" }),
                    "h-auto gap-2 rounded-xl whitespace-normal text-center",
                  )}
                >
                  <Icons.user className="h-4 w-4 shrink-0" />
                  {user
                    ? t("Ganti Akun untuk Mengakses Materi")
                    : t("Login untuk Mengakses Materi")}
                </a>
              ) : released && meeting.files && meeting.files.length > 0 ? (
                meeting.files.map((file, index, files) => (
                  <MaterialFileLink
                    key={file.id}
                    href={`/courses/materials/file/${file.materialId}/${file.id}`}
                    className={cn(
                      buttonVariants({ size: "lg", variant: "outline" }),
                      "gap-2 rounded-xl",
                    )}
                  >
                    {files.length > 1 ? t("Lihat Materi {n}", { n: index + 1 }) : t("Lihat Materi")}
                  </MaterialFileLink>
                ))
              ) : slideAvailable ? (
                <MaterialFileLink
                  href={`/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}/slide`}
                  className={cn(
                    buttonVariants({ size: "lg", variant: "outline" }),
                    "gap-2 rounded-xl",
                  )}
                >
                  {t("Lihat Slide (PDF)")}
                </MaterialFileLink>
              ) : (
                <span
                  className={cn(
                    buttonVariants({ size: "lg", variant: "outline" }),
                    "cursor-not-allowed gap-2 rounded-xl opacity-60",
                  )}
                  aria-disabled="true"
                >
                  <Icons.clock className="h-4 w-4" />
                  {released ? t("Slide Belum Diunggah") : t("Slide Terkunci")}
                </span>
              )}
            </div>
            {!entitled && (
              <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
                <Icons.user className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {user
                  ? t(
                      "Akun {email} tidak memiliki akses. Gunakan akun @if.itera.ac.id atau @student.itera.ac.id.",
                      { email: user.email },
                    )
                  : t(
                      "Login dengan akun @if.itera.ac.id atau @student.itera.ac.id untuk mengakses materi dan slide.",
                    )}
              </p>
            )}
            {entitled && !released && (
              <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
                <Icons.clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {t("Slide PDF pertemuan ini akan terbuka pada {date}.", { date: releaseLabel })}
              </p>
            )}
          </header>

          <div className="mt-8 space-y-6">
            <MaterialSection title={t("Capaian Pembelajaran")}>
              <ul className="space-y-3">
                {meeting.objectives.map((objective) => (
                  <li key={objective} className="flex gap-3 text-sm leading-relaxed sm:text-base">
                    <Icons.check className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <span>{objective}</span>
                  </li>
                ))}
              </ul>
            </MaterialSection>

            <MaterialSection title={t("Materi Inti")}>
              <ol className="grid gap-3 sm:grid-cols-2">
                {meeting.topics.map((topic, index) => (
                  <li
                    key={topic}
                    className="flex gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed"
                  >
                    <span className="font-bold text-primary">{index + 1}.</span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ol>
            </MaterialSection>

            <div className="grid gap-6 md:grid-cols-2">
              <MaterialSection title={t("Aktivitas Pembelajaran")}>
                <p className="leading-relaxed text-muted-foreground">{meeting.activity}</p>
              </MaterialSection>
              <MaterialSection title={t("Luaran")}>
                <p className="leading-relaxed text-muted-foreground">{meeting.deliverable}</p>
              </MaterialSection>
            </div>

            <section className="rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:p-7">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                {t("Asesmen")}
              </p>
              <p className="mt-2 leading-relaxed text-foreground">{meeting.assessment}</p>
            </section>

            <MaterialSection title={t("Referensi Utama")}>
              {meeting.readingScope ? (
                <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
                  <Icons.course className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="text-sm leading-relaxed sm:text-base">
                    <p className="font-medium text-foreground">
                      {softwareSecurityTextbook.citation}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {t("Bagian yang dibahas: {scope}.", { scope: meeting.readingScope })}
                    </p>
                  </div>
                </div>
              ) : (
                <ol className="space-y-3">
                  {meeting.references?.map((key) => {
                    const reference = softwareSecurityReferences[key];
                    return (
                      <li key={key}>
                        <a
                          href={reference.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-start gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline sm:text-base"
                        >
                          <Icons.externalLink className="mt-0.5 h-4 w-4 shrink-0" />
                          {reference.title}
                        </a>
                      </li>
                    );
                  })}
                  {meeting.customReferences?.map((reference) => (
                    <li key={reference.url}>
                      <a
                        href={reference.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-start gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline sm:text-base"
                      >
                        <Icons.externalLink className="mt-0.5 h-4 w-4 shrink-0" />
                        {reference.title}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </MaterialSection>
          </div>
        </article>

        <footer className="mt-10 flex flex-col justify-between gap-3 border-t border-border pt-6 sm:flex-row">
          {previousMeeting ? (
            <Link
              href={`/courses/keamanan-dalam-perangkat-lunak/pertemuan/${previousMeeting.number}`}
              className={cn(buttonVariants({ variant: "outline" }), "gap-2 rounded-lg")}
            >
              <Icons.chevronLeft className="h-4 w-4" />
              {t("Pertemuan {n}", { n: previousMeeting.number })}
            </Link>
          ) : (
            <span />
          )}
          {nextMeeting ? (
            <Link
              href={`/courses/keamanan-dalam-perangkat-lunak/pertemuan/${nextMeeting.number}`}
              className={cn(buttonVariants({ variant: "outline" }), "gap-2 rounded-lg")}
            >
              {t("Pertemuan {n}", { n: nextMeeting.number })}
              <Icons.chevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              href="/courses/keamanan-dalam-perangkat-lunak"
              className={cn(buttonVariants({ variant: "outline" }), "gap-2 rounded-lg")}
            >
              {t("Kembali ke Semua Materi")}
            </Link>
          )}
        </footer>
      </main>
    </ClientPageWrapper>
  );
}

function MaterialSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-background p-5 sm:p-7">
      <h2 className="mb-4 font-heading text-xl text-foreground sm:text-2xl">{title}</h2>
      {children}
    </section>
  );
}

const MATERIALS_DIR = path.join(process.cwd(), "materials", "software-security");

async function slideFileExists(meetingNumber: number) {
  const fileName = `Pertemuan-${String(meetingNumber).padStart(2, "0")}.pdf`;
  try {
    await access(path.join(MATERIALS_DIR, fileName), constants.R_OK);
    return true;
  } catch {
    return false;
  }
}
