import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllEducation } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { EducationTable } from "./EducationTable";

export default async function AdminEducationPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const items = await listAllEducation(token!);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Education")}</>} />
      <div className="flex items-center justify-end">
        <Link
          href="/admin-ifa/education/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New")}
        </Link>
      </div>
      <EducationTable items={items} />
    </div>
  );
}
