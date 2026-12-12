import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllSkills } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { SkillTable } from "./SkillTable";

export default async function AdminSkillsPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const items = await listAllSkills(token!);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Skills")}</>} />
      <div className="flex items-center justify-end">
        <Link
          href="/admin-ifa/skills/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New")}
        </Link>
      </div>
      <SkillTable items={items} />
    </div>
  );
}
