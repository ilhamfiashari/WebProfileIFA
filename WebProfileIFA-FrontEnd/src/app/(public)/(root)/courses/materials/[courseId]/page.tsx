import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientPageWrapper } from "../../../../_components/common/client-page-wrapper";
import { Icons } from "../../../../_components/common/icons";
import { buttonVariants } from "../../../../_components/ui/button";
import { cn } from "../../../../_lib/utils";
import { getCourseMaterials, getCourses } from "@/utils/api";
import { getT } from "@/i18n/server";

export const revalidate = 60;

export default async function CourseMaterialsPublicPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { t } = await getT();
  const { courseId } = await params;
  const [courses, materials] = await Promise.all([getCourses(), getCourseMaterials(courseId)]);
  const course = courses.find((item) => item.id === courseId);
  if (!course || materials === null) notFound();

  return (
    <ClientPageWrapper>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
          {t("← Kembali ke Teaching History")}
        </Link>
        <header className="mt-6 rounded-3xl border border-primary/20 bg-linear-to-br from-primary/15 via-background to-background p-6 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            {t("Materi Kuliah")}
          </p>
          <h1 className="mt-2 font-heading text-3xl sm:text-5xl">{course.name}</h1>
          {course.description && (
            <p className="mt-4 max-w-3xl leading-relaxed text-muted-foreground">
              {course.description}
            </p>
          )}
        </header>

        <section className="mt-10 grid gap-4 md:grid-cols-2">
          {materials.map((material) => {
            const released = !material.releaseAt || new Date(material.releaseAt) <= new Date();
            return (
              <article key={material.id} className="rounded-2xl border border-border p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {t("Pertemuan {n}", { n: material.meetingNumber })}
                  {material.phase ? ` · ${material.phase}` : ""}
                </p>
                <h2 className="mt-2 text-xl font-bold">{material.title}</h2>
                {material.overview && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {material.overview}
                  </p>
                )}
                <Link
                  href={`/courses/materials/${encodeURIComponent(courseId)}/${material.meetingNumber}`}
                  className={cn(buttonVariants({ size: "sm" }), "mt-5 gap-2 rounded-lg")}
                >
                  {released ? (
                    <Icons.externalLink className="h-4 w-4" />
                  ) : (
                    <Icons.clock className="h-4 w-4" />
                  )}
                  {released ? t("Lihat Materi") : t("Lihat Deskripsi")}
                </Link>
              </article>
            );
          })}
        </section>
      </main>
    </ClientPageWrapper>
  );
}
