import GridShape from "@/components/common/GridShape";
import { getT } from "@/i18n/server";
import { getGeneralSiteSettings } from "@/utils/api";
import Image from "next/image";
import { LocaleSwitcher } from "../../_components/common/locale-switcher";
import { ModeToggle } from "../../_components/common/mode-toggle";

/**
 * The split login screen shared by the student-facing gates (supervision,
 * perwalian, login verification): form on the left, brand panel on the right.
 * Defaults are the supervision gate's; other gates pass their own.
 */
export async function AuthGateShell({
  children,
  brand = "Monitoring Bimbingan IFA",
  tagline,
  illustration,
}: {
  children: React.ReactNode;
  /** Product name shown above the form on small screens. */
  brand?: string;
  /** Line under the logo on the brand panel. Already translated. */
  tagline?: string;
  /** Optional artwork shown above the logo on the brand panel. */
  illustration?: React.ReactNode;
}) {
  const { t } = await getT();
  const { logoUrl } = await getGeneralSiteSettings();
  return (
    <div className="relative w-full bg-background">
      <div className="relative flex min-h-screen w-full flex-col justify-center lg:flex-row lg:justify-normal">
        <div className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-6 flex items-center justify-end gap-2">
              <ModeToggle />
              <LocaleSwitcher />
            </div>
            <div className="mb-8 flex flex-col items-center gap-2 lg:hidden">
              <Image
                src={logoUrl || "/images/logo.png"}
                alt="IFA"
                width={965}
                height={400}
                className="h-12 w-auto"
                priority
              />
              <span className="font-heading text-xl text-foreground">{brand}</span>
            </div>
            {children}
          </div>
        </div>
        <div className="hidden w-full items-center bg-brand-950 lg:grid lg:w-1/2">
          <div className="relative z-1 flex items-center justify-center">
            <GridShape />
            <div className="flex max-w-xs flex-col items-center">
              {illustration}
              <Image
                src={logoUrl || "/images/logo.png"}
                alt="IFA"
                width={965}
                height={400}
                className="mb-4 h-10 w-auto"
                priority
              />
              <p className="text-center text-white/60">
                {tagline ?? t("Pantau jadwal, dokumen, dan progress bimbingan tugas akhir kamu.")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
