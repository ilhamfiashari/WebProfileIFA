import { formatReleaseDate } from "@/data/software-security-schedule";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getT } from "@/i18n/server";
import { getCourseMaterialReleaseInfo } from "@/lib/courseMaterialAccess";
import { canBypassReleaseGate, canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import { getCourseMaterials, getCourses } from "@/utils/api";
import { ClientPageWrapper } from "../../../../../_components/common/client-page-wrapper";
import { DownloadRestrictedDialog } from "../../../../../_components/common/download-restricted-dialog";
import { Icons } from "../../../../../_components/common/icons";
import { MaterialFileLink } from "../../../../../_components/common/material-file-link";
import { MaterialUnavailableDialog } from "../../../../../_components/common/material-unavailable-dialog";
import { buttonVariants } from "../../../../../_components/ui/button";
import { cn } from "../../../../../_lib/utils";
import { MaterialAccessGate } from "./MaterialAccessGate";

// Reads the visitor's session to decide whether to include real download
// links in the response, so this page can no longer be statically
// revalidated on a timer — see the plan's rendering note.

const lines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export default async function CourseMaterialPublicPage({
  params,
}: {
  params: Promise<{ courseId: string; meeting: string }>;
}) {
  const { t, locale } = await getT();
  const { courseId, meeting } = await params;
  const [courses, materials, user] = await Promise.all([
    getCourses(),
    getCourseMaterials(courseId),
    getCurrentUser(),
  ]);
  const course = courses.find((item) => item.id === courseId);
  const material = materials?.find((item) => item.meetingNumber === Number(meeting));
  if (!course || !material) notFound();
  const entitled = await canDownloadMaterials(user);
  const released =
    !material.releaseAt || new Date(material.releaseAt) <= new Date() || canBypassReleaseGate(user);
  const currentPath = `/courses/materials/${encodeURIComponent(courseId)}/${meeting}`;

  const hasFiles = material.files.length > 0;
  const downloadFiles = material.files.map((file, index) => ({
    url: `/courses/materials/file/${material.id}/${file.id}`,
    label: material.files.length > 1 ? t("Buka Materi {n}", { n: index + 1 }) : t("Buka Materi"),
  }));

  // Only fetch the access-code grant when it's actually relevant, and skip it
  // for the superadmin preview bypass — same trust boundary as the download
  // route, so the button shown here never promises more than that route allows.
  const needsAccessCodeCheck =
    released &&
    entitled &&
    hasFiles &&
    material.accessCodeEnabled &&
    !canBypassReleaseGate(user) &&
    !!user;
  const granted = needsAccessCodeCheck
    ? ((await getCourseMaterialReleaseInfo(material.id, user!.email))?.granted ?? false)
    : true;

  return (
    <ClientPageWrapper>
      <DownloadRestrictedDialog
        loginHref={`/api/auth/google/login?redirect_to=${encodeURIComponent(currentPath)}`}
        email={user?.email}
      />
      <MaterialUnavailableDialog backHref={`/courses/materials/${encodeURIComponent(courseId)}`} />
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          href={`/courses/materials/${encodeURIComponent(courseId)}`}
          className="text-sm font-medium text-primary hover:underline"
        >
          {t("← Kembali ke semua materi")}
        </Link>
        <header className="mt-6 rounded-3xl border border-primary/20 bg-linear-to-br from-primary/15 via-background to-background p-6 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            {t("{name} · Pertemuan {n}", { name: course.name, n: material.meetingNumber })}
          </p>
          <h1 className="mt-2 font-heading text-3xl sm:text-5xl">{material.title}</h1>
          {material.overview && (
            <p className="mt-4 leading-relaxed text-muted-foreground">{material.overview}</p>
          )}
          {released && hasFiles && entitled && granted && (
            <div className="mt-6 flex flex-wrap gap-2">
              {downloadFiles.map((file) => (
                <MaterialFileLink
                  key={file.url}
                  href={file.url}
                  className={cn(buttonVariants(), "gap-2 rounded-lg")}
                >
                  {file.label}
                </MaterialFileLink>
              ))}
            </div>
          )}
          {released && hasFiles && entitled && !granted && (
            <MaterialAccessGate materialId={material.id} files={downloadFiles} />
          )}
          {released && hasFiles && !entitled && (
            <div className="mt-6">
              <a
                href={`/api/auth/google/login?redirect_to=${encodeURIComponent(currentPath)}`}
                className={cn(
                  buttonVariants(),
                  "h-auto gap-2 rounded-lg whitespace-normal text-center",
                )}
              >
                <Icons.user className="h-4 w-4 shrink-0" />
                {user ? t("Ganti Akun untuk Mengakses Materi") : t("Login untuk Mengakses Materi")}
              </a>
              <p className="mt-2 text-sm text-muted-foreground">
                {user
                  ? t(
                      "Akun {email} tidak memiliki akses. Gunakan akun @if.itera.ac.id atau @student.itera.ac.id.",
                      { email: user.email },
                    )
                  : t(
                      "Materi hanya dapat diakses dengan akun @if.itera.ac.id atau @student.itera.ac.id.",
                    )}
              </p>
            </div>
          )}
        </header>

        <div className="mt-8 space-y-6">
          {lines(material.objectives).length > 0 && (
            <Section title={t("Capaian Pembelajaran")}>
              <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
                {lines(material.objectives).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Section>
          )}
          {lines(material.topics).length > 0 && (
            <Section title={t("Materi Inti")}>
              <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                {lines(material.topics).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </Section>
          )}
          {material.activity && (
            <Section title={t("Aktivitas Pembelajaran")}>
              <p>{material.activity}</p>
            </Section>
          )}
          {material.deliverable && (
            <Section title={t("Luaran")}>
              <p>{material.deliverable}</p>
            </Section>
          )}
          {material.assessment && (
            <Section title={t("Asesmen")}>
              <p>{material.assessment}</p>
            </Section>
          )}
          {!released && material.releaseAt && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
              {t("Materi akan dibuka pada {date}.", {
                date: formatReleaseDate(new Date(material.releaseAt), locale),
              })}
            </section>
          )}
        </div>
      </main>
    </ClientPageWrapper>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-background p-5 sm:p-7">
      <h2 className="mb-4 font-heading text-xl sm:text-2xl">{title}</h2>
      <div className="leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}
