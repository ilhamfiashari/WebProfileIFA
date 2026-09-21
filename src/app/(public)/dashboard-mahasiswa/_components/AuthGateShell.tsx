import Image from "next/image";
import GridShape from "@/components/common/GridShape";
import { getT } from "@/i18n/server";
import { LocaleSwitcher } from "../../_components/common/locale-switcher";

export async function AuthGateShell({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <div className="relative w-full bg-background">
      <div className="relative flex min-h-screen w-full flex-col justify-center lg:flex-row lg:justify-normal">
        <div className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-6 flex justify-end">
              <LocaleSwitcher />
            </div>
            <div className="mb-8 flex flex-col items-center gap-2 lg:hidden">
              <Image
                src="/images/logo.png"
                alt="IFA"
                width={965}
                height={400}
                className="h-12 w-auto"
                priority
              />
              <span className="font-heading text-xl text-foreground">Monitoring Bimbingan IFA</span>
            </div>
            {children}
          </div>
        </div>
        <div className="hidden w-full items-center bg-brand-950 lg:grid lg:w-1/2">
          <div className="relative z-1 flex items-center justify-center">
            <GridShape />
            <div className="flex max-w-xs flex-col items-center">
              <Image
                src="/images/logo.png"
                alt="IFA"
                width={965}
                height={400}
                className="mb-4 h-10 w-auto"
                priority
              />
              <p className="text-center text-white/60">
                {t("Pantau jadwal, dokumen, dan progress bimbingan tugas akhir kamu.")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
