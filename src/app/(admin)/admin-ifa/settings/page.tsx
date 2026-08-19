import { requireAdminUser } from "@/lib/adminAuth";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function AdminSettingsPage() {
  const user = await requireAdminUser();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Settings</h1>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">Signed in as</p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{user.username}</p>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">Change password</p>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
