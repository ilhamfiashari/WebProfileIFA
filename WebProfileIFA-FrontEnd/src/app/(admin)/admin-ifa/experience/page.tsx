import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllExperience } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { ExperienceTable } from "./ExperienceTable";

export default async function AdminExperiencePage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const items = await listAllExperience(token!);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Experience")}</>} />
      <div className="flex items-center justify-end">
        <Link
          href="/admin-ifa/experience/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New")}
        </Link>
      </div>
      <ExperienceTable items={items} />
    </div>
  );
}
