import GridShape from "@/components/common/GridShape";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata = {
  title: "Reset password admin",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <div className="relative z-1 w-full bg-white dark:bg-gray-900">
      <div className="relative flex h-screen w-full flex-col lg:flex-row">
        <div className="flex w-full flex-col justify-center px-6 lg:w-1/2">
          <div className="mx-auto w-full max-w-md">
            <ResetPasswordForm />
          </div>
        </div>
        <div className="hidden w-full items-center bg-brand-950 dark:bg-white/5 lg:grid lg:w-1/2">
          <div className="relative z-1 flex items-center justify-center">
            <GridShape />
            <div className="flex max-w-xs flex-col items-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-lg font-bold text-white">
                IFA
              </span>
              <p className="text-center text-gray-400 dark:text-white/60">
                Buat password baru untuk akun admin.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
