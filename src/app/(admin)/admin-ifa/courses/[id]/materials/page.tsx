import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { getCourseAny, listCourseMaterials } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MaterialTable } from "./MaterialTable";

export default async function CourseMaterialsPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [course, items] = await Promise.all([
    getCourseAny(token, id),
    listCourseMaterials(token, id),
  ]);
  if (!course) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link href="/admin-ifa/courses" className="text-sm text-brand-500 hover:text-brand-600">
            {t("← Kembali ke mata kuliah")}
          </Link>
          <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Materi · {name}", { name: course.name })}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t("Atur isi, jadwal rilis, tautan berkas, dan status setiap pertemuan.")}
          </p>
        </div>
        <Link
          href={`/admin-ifa/courses/${encodeURIComponent(id)}/materials/new`}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("Tambah materi")}
        </Link>
      </div>
      <MaterialTable courseId={id} items={items} />
    </div>
  );
}
