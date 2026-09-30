import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getCurrentUser, getPendingMfaSession } from "@/lib/userSession";
import { getGeneralSiteSettings, getPerwalianAccess } from "@/utils/api";
import { ArrowRight, Bot, CalendarDays, FileText, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icons } from "../_components/common/icons";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { ModeToggle } from "../_components/common/mode-toggle";
import { buttonVariants } from "../_components/ui/button";
import { cn } from "../_lib/utils";
import { PerwalianDashboard } from "./PerwalianDashboard";
import { PerwalianLogout } from "./PerwalianLogout";
import { PerwalianRegistrationDialog } from "./PerwalianRegistrationDialog";

const PATH = "/perwalian-mhs-ifa";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Chatbot Perwalian IFA"),
    description: t("Asisten akademik mahasiswa Informatika ITERA."),
    robots: { index: false, follow: false },
  };
}

export default async function PerwalianPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; filter?: string; guide?: string; issue?: string }>;
}) {
  const { t } = await getT();
  await assertMenuVisible("perwalian");
  const generalSettings = await getGeneralSiteSettings();

  const params = await searchParams;
  const view =
    params.view === "history" ||
    params.view === "issues" ||
    params.view === "guide" ||
    params.view === "report" ||
    params.view === "profile" ||
    params.view === "settings" ||
    params.view === "sessions"
      ? params.view
      : "chat";
  const allowedFilters =
    view === "issues"
      ? ["all", "krs", "schedule", "lecturer", "system", "administration", "resolved"]
      : view === "guide"
        ? ["all", "krs", "schedule", "advising", "academic", "system"]
        : ["all", "krs", "schedule", "issues", "saved"];
  const filter = allowedFilters.includes(params.filter || "") ? params.filter! : "all";
  const guideId = ["krs", "schedule", "consultation", "course-change"].includes(params.guide || "")
    ? params.guide!
    : "krs";
  // Ids are cuids; anything else can't match a row, so it isn't passed on.
  const issueId = /^[a-z0-9]{10,40}$/.test(params.issue || "") ? params.issue! : "";
  const requestedPath = view === "chat" ? PATH : `${PATH}?view=${view}`;

  const user = PERWALIAN_OPEN ? await getCurrentUser() : null;
  if (!user && PERWALIAN_OPEN && (await getPendingMfaSession())) {
    redirect(`/verifikasi-login?next=${encodeURIComponent(requestedPath)}`);
  }
  const { access, error } = user
    ? await getPerwalianAccess(user.email)
    : { access: null, error: null };

  // Only the server-verified allow-list entry created by an approval grants
  // access. A pending request and a signed-in campus account are not enough.
  if (user && access?.registered && access.student) {
    return (
      <PerwalianDashboard
        user={user}
        student={access.student}
        view={view}
        filter={filter}
        guideId={guideId}
        issueId={issueId}
      />
    );
  }

  let callToAction: React.ReactNode = (
    <button type="button" disabled className={ctaClass}>
      <Icons.gmail className="mr-3 h-5 w-5" />
      {t("Segera hadir")}
    </button>
  );
  let statusNote = t("Login akan dibuka setelah chatbot perwalian tersedia.");

  if (PERWALIAN_OPEN && !user) {
    callToAction = (
      <a
        href={`/api/auth/google/login?redirect_to=${encodeURIComponent(requestedPath)}`}
        className={cn(ctaClass, "cursor-pointer opacity-100")}
      >
        <Icons.gmail className="mr-3 h-5 w-5" />
        {t("Masuk dengan Gmail")}
      </a>
    );
    statusNote = t("Gunakan akun kampus atau akun yang sudah disetujui.");
  } else if (user && !access) {
    callToAction = (
      <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400 sm:max-w-[550px]">
        {t(error || "Gunakan akun @student.itera.ac.id atau @if.itera.ac.id.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user.email}`;
  } else if (access?.registered) {
    callToAction = (
      <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400 sm:max-w-[550px]">
        {t("Profil perwalian belum dapat dimuat. Coba buka ulang halaman ini.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user?.email}`;
  } else if (access?.pending) {
    callToAction = (
      <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400 sm:max-w-[550px]">
        {t("Pengajuan kamu sebagai mahasiswa wali sedang diproses.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user?.email}`;
  } else if (access && user) {
    callToAction = (
      <div className="w-full sm:max-w-[550px]">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          {t(
            "Email kamu belum terdaftar sebagai mahasiswa wali. Ajukan sebagai mahasiswa wali melalui tombol di bawah ini.",
          )}
        </div>
        <div className="mt-4">
          <PerwalianRegistrationDialog email={user.email} nim={access.nim} />
        </div>
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user.email}`;
  }

  return (
    <main className="h-dvh overflow-hidden bg-background text-foreground">
      <section className="relative mx-auto grid h-dvh w-full overflow-hidden bg-background lg:grid-cols-[46%_54%]">
        <div className="relative isolate flex h-dvh min-h-0 flex-col overflow-hidden bg-background px-5 py-6 sm:px-10 sm:py-7 lg:px-[17%] lg:py-6 xl:py-8">
          <div className="pointer-events-none absolute -left-32 top-12 -z-10 h-56 w-56 rounded-full bg-muted" />
          <div className="pointer-events-none absolute -bottom-36 -left-24 -z-10 h-72 w-72 rounded-full border-[38px] border-muted" />
          <div className="flex items-center justify-end gap-2">
            <ModeToggle />
            <LocaleSwitcher className="border-border bg-background shadow-sm" />
          </div>
          <div className="my-auto pt-4">
            <h1 className="pb-1 font-heading text-[38px] leading-[1.02] tracking-[-0.045em] text-foreground sm:text-5xl xl:text-6xl">
              {t("Chatbot")}
              <span className="mt-1 block pb-[0.16em] leading-[1.1] bg-linear-to-r from-[#13bcec] via-[#1889f4] to-[#7116ff] bg-clip-text text-transparent">
                {t("Perwalian IFA")}
              </span>
            </h1>
            <p className="mt-4 max-w-[530px] text-[15px] leading-[1.45] text-muted-foreground sm:text-[17px]">
              {t(
                "Masuk dengan Gmail untuk membuka Perwalian. Akun baru memerlukan persetujuan admin.",
              )}
            </p>
            <div className="mt-6">{callToAction}</div>
            <p className="mt-3 text-xs text-muted-foreground sm:text-sm">{statusNote}</p>
          </div>
          <div className="mt-6 grid max-w-[565px] grid-cols-2 overflow-hidden rounded-[21px] border border-border bg-background shadow-[0_10px_28px_rgba(35,66,126,0.06)]">
            <Feature
              icon={<MessageCircle />}
              color="bg-[#eee9ff] text-[#6b30eb] dark:bg-violet-950 dark:text-violet-300"
              title={t("Tanya Kapan Saja")}
              description={t("Dapatkan jawaban cepat 24/7.")}
            />
            <Feature
              icon={<CalendarDays />}
              color="bg-[#dffaf2] text-[#13c28c] dark:bg-emerald-950 dark:text-emerald-300"
              title={t("Informasi Akademik")}
              description={t("Jadwal, KRS, kurikulum, dan banyak lagi.")}
            />
          </div>
          <div className="mt-5 flex items-center gap-4 text-sm font-semibold text-foreground">
            <Link
              href="/"
              className="inline-flex items-center gap-2 transition hover:text-[#1768f2]"
            >
              <span className="text-xl leading-none">←</span>
              {t("Kembali ke situs utama")}
            </Link>
            {user && PERWALIAN_OPEN && <PerwalianLogout />}
          </div>
        </div>
        <PerwalianHeroArt t={t} logoUrl={generalSettings.logoUrl} />
      </section>
    </main>
  );
}

const ctaClass = cn(
  buttonVariants({ size: "lg" }),
  "h-[54px] w-full cursor-not-allowed rounded-xl bg-[#1768f2] text-[15px] shadow-[0_12px_24px_rgba(26,101,241,0.26)] opacity-90 sm:max-w-[550px]",
);

function Feature({
  icon,
  color,
  title,
  description,
}: { icon: React.ReactNode; color: string; title: string; description: string }) {
  return (
    <div className="flex min-h-[156px] gap-3 px-3 py-4 first:border-r first:border-border sm:px-4">
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", color)}>
        {icon}
      </span>
      <div>
        <h2 className="text-[13px] font-bold leading-5 text-foreground sm:text-sm">{title}</h2>
        <p className="mt-1 text-[12px] leading-[1.45] text-muted-foreground sm:text-[13px]">
          {description}
        </p>
      </div>
    </div>
  );
}

function PerwalianHeroArt({
  t,
  logoUrl,
}: {
  t: (source: string) => string;
  logoUrl: string | null;
}) {
  const prompts = [
    t("Cara mengisi KRS bagaimana?"),
    t("Jadwal perwalian semester ini?"),
    t("Syarat pengambilan mata kuliah?"),
  ];
  return (
    <aside className="relative hidden h-dvh overflow-hidden bg-[radial-gradient(circle_at_20%_0%,#4a3ee2_0,transparent_30%),linear-gradient(135deg,#24228f_0%,#122978_53%,#081c56_100%)] p-8 lg:block">
      <div className="absolute inset-0 opacity-15 [background-image:linear-gradient(rgba(162,179,255,.7)_1px,transparent_1px),linear-gradient(90deg,rgba(162,179,255,.7)_1px,transparent_1px)] [background-size:64px_64px]" />
      <p className="absolute right-6 top-6 z-10 max-w-32 -rotate-12 text-center font-serif text-2xl leading-tight text-[#a9c7ff]">
        {t("Teman Perjalanan Studi Anda")}
      </p>
      <FloatingTile className="left-[11%] top-[13%] -rotate-[9deg]">
        <span className="text-4xl">🎓</span>
      </FloatingTile>
      <FloatingTile className="right-[9%] top-[31%] rotate-[9deg]">
        <CalendarDays className="h-10 w-10 text-[#c6d8ff]" />
      </FloatingTile>
      <FloatingTile className="left-[13%] top-[32%] -rotate-[13deg]">
        <FileText className="h-9 w-9 text-[#c6d8ff]" />
      </FloatingTile>
      <FloatingTile className="right-[8%] top-[49%] rotate-[10deg]">
        <span className="text-4xl">📖</span>
      </FloatingTile>
      <div className="absolute left-[28%] top-[19%] z-10 w-[61%] min-w-[480px] overflow-hidden rounded-[31px] border border-white/55 bg-white/95 shadow-[0_30px_75px_rgba(1,9,62,0.38)]">
        <div className="flex items-center border-b border-[#dfe6f3] px-7 py-4">
          <Image
            src={logoUrl || "/images/logo.png"}
            alt="IFA"
            width={965}
            height={400}
            className="h-auto w-16 mix-blend-multiply"
          />
          <div className="ml-4">
            <p className="font-bold text-[#081b4d]">{t("Chatbot Perwalian")}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5b6a89]">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              {t("Pratinjau")}
            </p>
          </div>
        </div>
        <div className="h-[355px] bg-white px-7 py-7">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e9f4ff]">
              <Bot className="h-6 w-6 text-[#1768f2]" />
            </span>
            <p className="max-w-[270px] rounded-[20px] rounded-tl-sm bg-[#f1f4f9] px-5 py-4 text-[15px] leading-6 text-[#0b1f50]">
              <strong>{t("Halo! 👋")}</strong>
              <br />
              {t("Saya chatbot perwalian IFA.")}
              <br />
              {t("Ada yang bisa saya bantu?")}
            </p>
          </div>
          <div className="mt-5 ml-auto flex max-w-[300px] flex-col gap-2">
            {prompts.map((prompt) => (
              <p
                key={prompt}
                className="flex items-center justify-between rounded-full bg-[#edf4ff] px-5 py-3 text-sm text-[#1557cc]"
              >
                {prompt}
                <ArrowRight className="h-4 w-4" />
              </p>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-[#dfe6f3] px-5 py-4">
          <div className="flex-1 rounded-2xl bg-[#f1f3f8] px-5 py-3 text-sm text-[#a1adc2]">
            {t("Tulis pertanyaan Anda di sini...")}
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2374f4] text-white">
            ➤
          </span>
        </div>
      </div>
      {/* The chatbot is foreground artwork, constrained to the empty lower-
          left corner so it cannot cover any chat text or quick questions. */}
      <div className="pointer-events-none absolute bottom-[7%] left-[1%] z-20 h-[37%] w-[31%]">
        <div className="absolute left-[2%] top-0 w-32 -rotate-12 rounded-[35%] bg-white px-4 py-4 text-center font-serif text-base font-bold leading-tight text-[#132b79] shadow-xl">
          {t("Tanya Perwalian? Pasti Ada Jawabannya!")}
        </div>
        <Image
          src="/images/perwalian-chatbot-hero.png"
          alt={t("Asisten chatbot perwalian")}
          fill
          className="object-contain object-bottom"
          sizes="(min-width: 1024px) 26vw, 0px"
          priority
        />
      </div>
      <div className="absolute bottom-0 right-[7%] h-40 w-60 rounded-t-[35px] bg-[linear-gradient(155deg,#5cbdff,#1b5ee7_62%,#2634a6)] shadow-[0_-12px_25px_rgba(113,172,255,.2)]" />
      <div className="absolute bottom-0 right-6 h-36 w-20 rounded-t-full bg-[linear-gradient(145deg,#61d75b,#14753d)] opacity-80" />
    </aside>
  );
}

function FloatingTile({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "absolute z-10 flex h-24 w-24 items-center justify-center rounded-[22px] border border-[#9dafef]/70 bg-[#6070cb]/45 shadow-xl backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}
