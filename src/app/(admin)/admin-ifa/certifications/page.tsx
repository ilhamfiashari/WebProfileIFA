import Link from "next/link";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllCertifications } from "@/lib/adminApi";
import { CertificationTable } from "./CertificationTable";
import { PlusIcon } from "@/icons";

export default async function AdminCertificationsPage() {
  const token = await getAdminToken();
  const items = await listAllCertifications(token!);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Certifications</h1>
        <Link
          href="/admin-ifa/certifications/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          New
        </Link>
      </div>
      <CertificationTable items={items} />
    </div>
  );
}
