import Image from "next/image";

import { requireAdminUser } from "@/lib/adminAuth";

export default async function SiteSettingsPage() {
  await requireAdminUser();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Site Settings</h1>

      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">Logo</p>
        <div className="flex items-center gap-6 rounded-lg border border-dashed border-gray-200 p-6 dark:border-gray-700">
          <Image
            src="/images/ilham.JPG"
            alt="Ilham Firman Ashari"
            width={48}
            height={48}
            className="h-12 w-12 rounded-lg object-cover"
          />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          More site-wide settings will land here.
        </p>
      </div>
    </div>
  );
}
