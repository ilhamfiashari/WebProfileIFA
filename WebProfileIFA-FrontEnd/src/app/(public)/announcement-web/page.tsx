import { getT } from "@/i18n/server";
import type { TFunction } from "@/i18n/translate";
import { sanitizeRedirectPath } from "@/lib/googleOAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import {
  Bell,
  Calendar,
  CalendarClock,
  Check,
  GraduationCap,
  Mail,
  MousePointerClick,
  ScrollText,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { AcknowledgeButton } from "./AcknowledgeButton";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Pengumuman Penting"),
    description: t("Pengumuman penting mekanisme bimbingan tugas akhir mahasiswa bimbingan IFA."),
  };
}

type StepImage = { src: string; width: number; height: number; alt: string; caption: string };

type Step = {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  images?: StepImage[];
  tone: string;
};

// Plain-text mirror of dashboard-mahasiswa/panduan — deliberately no <Link>
// or <a> anywhere in this file. This page is a mandatory read-through gate,
// not a place to navigate away from before acknowledging it.
function buildSteps(t: TFunction): Step[] {
  return [
    {
      icon: Calendar,
      title: t("Login & cek jadwal"),
      description: (
        <>
          {t("Buka")} <strong>{t("Dashboard Mahasiswa")}</strong>{" "}
          {t(
            "lalu login dengan akun Gmail yang sudah didaftarkan dosen pembimbing — jadwal dan kalender dosen pembimbing langsung tampil di sana. Belum bisa login? Hubungi dosen pembimbing untuk didaftarkan terlebih dahulu.",
          )}
        </>
      ),
      images: [
        {
          src: "/images/guide/login-beranda.png",
          width: 2560,
          height: 400,
          alt: t("Tombol Login di kanan atas website ilhamfirmanashari.my.id"),
          caption: t("1. Tekan tombol Login di kanan atas, lalu masuk dengan akun Gmail kamu."),
        },
        {
          src: "/images/guide/dashboard-stats-awal.png",
          width: 1704,
          height: 368,
          alt: t(
            "Dashboard Mahasiswa setelah login, menampilkan sapaan nama dan ringkasan progress 0%",
          ),
          caption: t("2. Setelah login, kamu langsung masuk ke Dashboard Mahasiswa."),
        },
      ],
      tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
    },
    {
      icon: MousePointerClick,
      title: t("Pilih jadwal bimbingan"),
      description: (
        <>
          {t("Pilih slot yang tersedia di kalender dashboard atau menu")}{" "}
          <strong>{t("Jadwal Bimbingan")}</strong>.{" "}
          <span className="font-semibold text-amber-600 dark:text-amber-400">{t("Penting:")}</span>{" "}
          {t("kalau sudah memilih jadwal tapi belum mengisi Riwayat Bimbingan hingga")}{" "}
          <strong>{t("batas waktu sesi (default 24 jam sebelum jadwal dimulai)")}</strong>
          {t(
            ", jadwal otomatis dibatalkan dan kamu tidak bisa mengisi jadwal itu lagi di hari yang sama.",
          )}
          <br />
          <br />
          {t(
            "Kalau dosen pembimbing belum mengatur kuota untuk jadwal bimbingan di hari yang ditetapkan, ada kemungkinan jadwalnya belum fix dan kamu belum bisa memilih tanggal tersebut. Alternatif: konfirmasi langsung ke dosen pembimbing lewat WhatsApp.",
          )}
          <br />
          <br />
          <span className="font-semibold text-amber-600 dark:text-amber-400">{t("Catatan:")}</span>{" "}
          {t(
            "untuk alasan kegiatan urgent / dadakan, jadwal bimbingan yang sudah kamu pilih dapat dibatalkan oleh dosen pembimbing.",
          )}
          <br />
          <br />
          {t("Tips: kalau tulisan")}{" "}
          <span className="inline-flex items-center gap-1 font-semibold">
            {t("Bimbingan Mahasiswa")}
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          </span>{" "}
          {t(
            "di kalender sudah ada tanda centang, artinya kuota untuk tanggal itu sudah diatur dan siap dipilih.",
          )}
        </>
      ),
      images: [
        {
          src: "/images/guide/kalender-kuota-bimbingan.png",
          width: 1704,
          height: 1982,
          alt: t(
            "Kalender dosen pembimbing: tanggal 11 September dengan Bimbingan Mahasiswa bertanda centang (kuota sudah diatur), tanggal 18 belum ada tanda centang",
          ),
          caption: t(
            "1. Cek kalender — tanggal 11 sudah ada tanda centang (kuota siap), tanggal 18 belum.",
          ),
        },
        {
          src: "/images/guide/jadwal-tersedia-sebelum-pilih.png",
          width: 1704,
          height: 362,
          alt: t(
            "Halaman Jadwal Bimbingan, tab Jadwal Tersedia, dengan tombol Pilih pada tanggal yang tersedia",
          ),
          caption: t('2. Atau lewat menu "Jadwal Bimbingan" → tab Jadwal Tersedia, tekan Pilih.'),
        },
        {
          src: "/images/guide/jadwal-tersedia-setelah-pilih.png",
          width: 1704,
          height: 256,
          alt: t("Baris jadwal berubah status menjadi Terdaftar setelah tombol Pilih ditekan"),
          caption: t("3. Status langsung berubah jadi Terdaftar begitu berhasil dipilih."),
        },
        {
          src: "/images/guide/jadwal-saya-mendatang.png",
          width: 1704,
          height: 276,
          alt: t(
            "Tab Jadwal Saya menampilkan jadwal yang baru didaftarkan di bawah Jadwal Mendatang",
          ),
          caption: t('4. Jadwal yang sudah dipilih muncul di tab "Jadwal Saya".'),
        },
      ],
      tone: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
    },
    {
      icon: CalendarClock,
      title: t("Jadwal dibuka mingguan"),
      description: t("Jadwal bimbingan yang tampil hanya untuk 7 hari ke depan dari hari ini."),
      images: [
        {
          src: "/images/guide/jadwal-tersedia-sebelum-pilih.png",
          width: 1704,
          height: 362,
          alt: t("Baris jadwal di luar jendela 7 hari berstatus Belum dibuka"),
          caption: t('Tanggal yang masih di luar jendela 7 hari berstatus "Belum dibuka".'),
        },
      ],
      tone: "bg-cyan-100 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400",
    },
    {
      icon: TrendingUp,
      title: t("Isi riwayat, progress bertambah"),
      description: t(
        "Progress TA naik 20% setiap Bab (I-V) yang statusnya sudah disetujui dosen pembimbing — bukan sekadar diunggah.",
      ),
      images: [
        {
          src: "/images/guide/riwayat-progress-60.png",
          width: 1704,
          height: 572,
          alt: t(
            "Halaman Riwayat Bimbingan menampilkan satu entri dengan status Disetujui dan catatan dosen",
          ),
          caption: t('Setiap entri riwayat yang berstatus "Disetujui" menambah 20% progress.'),
        },
      ],
      tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
    },
    {
      icon: Bell,
      title: t("Notifikasi catatan dosen"),
      description: t(
        "Kalau dosen pembimbing sudah memberikan catatan, kamu akan lihat notifikasi di dashboard (ikon lonceng) dan juga menerima email.",
      ),
      images: [
        {
          src: "/images/guide/notifikasi-catatan-dosen-v2.png",
          width: 896,
          height: 396,
          alt: t(
            "Ikon lonceng notifikasi di header dashboard menampilkan dropdown berisi catatan dosen terbaru",
          ),
          caption: t("Ikon lonceng di header menampilkan catatan dosen terbaru."),
        },
      ],
      tone: "bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400",
    },
    {
      icon: ScrollText,
      title: t("Siap Seminar Proposal"),
      description: t("Tercapai setelah Bab I, Bab II, dan Bab III disetujui (60%)."),
      images: [
        {
          src: "/images/guide/stats-siap-seminar-60.png",
          width: 1704,
          height: 234,
          alt: t(
            "Kartu ringkasan dashboard menampilkan Progress TA 60% dan Tahap Saat Ini: Siap Seminar Proposal",
          ),
          caption: t('Kartu ringkasan di dashboard berubah jadi "Siap Seminar Proposal".'),
        },
      ],
      tone: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400",
    },
    {
      icon: GraduationCap,
      title: t("Siap Sidang Akhir"),
      description: t("Tercapai setelah Bab IV dan Bab V juga disetujui (100%)."),
      images: [
        {
          src: "/images/guide/stats-siap-sidang-100.png",
          width: 1704,
          height: 178,
          alt: t(
            "Kartu ringkasan dashboard menampilkan Progress TA 100% dan Tahap Saat Ini: Siap Sidang Akhir",
          ),
          caption: t('Progress 100% — kartu ringkasan berubah jadi "Siap Sidang Akhir".'),
        },
        {
          src: "/images/guide/riwayat-progress-100.png",
          width: 1704,
          height: 572,
          alt: t(
            "Halaman Riwayat Bimbingan menampilkan lima entri Bab I-V, semuanya berstatus Disetujui",
          ),
          caption: t("Semua Bab I-V sudah berstatus Disetujui di Riwayat Bimbingan."),
        },
      ],
      tone: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-950 dark:text-fuchsia-400",
    },
    {
      icon: Mail,
      title: t("Reminder otomatis"),
      description: t(
        "Kalau lebih dari 8 minggu sejak terdaftar belum pernah melaporkan progress sama sekali, sistem akan mengirim email pengingat otomatis — berulang setiap minggu sampai kamu mulai bimbingan.",
      ),
      images: [
        {
          src: "/images/guide/email-reminder-otomatis.png",
          width: 1152,
          height: 732,
          alt: t(
            "Contoh email pengingat otomatis 'Pengingat: belum ada bimbingan tercatat' dengan tombol Daftar Jadwal Bimbingan",
          ),
          caption: t("Contoh email pengingat yang dikirim otomatis ke email kamu."),
        },
      ],
      tone: "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400",
    },
  ];
}

type AnnouncementPageProps = {
  searchParams: Promise<{ next?: string }>;
};

function StepImages({ images }: { images: StepImage[] }) {
  return (
    <div className={`mt-4 grid gap-4 ${images.length > 1 ? "sm:grid-cols-2" : ""}`}>
      {images.map((image) => (
        <figure key={image.src + image.caption} className="flex flex-col">
          <Image
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            className="w-full rounded-xl border border-border"
          />
          <figcaption className="mt-1.5 text-xs text-muted-foreground">{image.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default async function AnnouncementWebPage({ searchParams }: AnnouncementPageProps) {
  const { t, locale } = await getT();
  const STEPS = buildSteps(t);
  const { next } = await searchParams;
  const destination = sanitizeRedirectPath(next ?? null, "/dashboard-mahasiswa");
  const generalSettings = await getGeneralSiteSettings();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-8 sm:py-12">
      <div className="flex justify-center">
        <Image
          src={generalSettings.logoUrl || "/images/logo.png"}
          alt={t(generalSettings.siteTitle)}
          width={965}
          height={400}
          className="h-14 w-auto"
          priority
        />
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>{t("Disclaimer:")}</strong>{" "}
          {t(
            "Web bimbingan ini digunakan secara spesifik untuk monitoring, terkhusus mahasiswa bimbingan IFA.",
          )}
        </p>
      </div>

      <div>
        <h1 className="font-heading text-2xl text-foreground">{t("Pengumuman Penting")}</h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Pedoman mekanisme bimbingan tugas akhir — mohon dibaca sampai selesai sebelum melanjutkan.",
          )}
        </p>
      </div>

      {locale !== "id" && (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
          {t(
            "Catatan: tangkapan layar di panduan ini masih menampilkan antarmuka berbahasa Indonesia.",
          )}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-muted/30 p-4 sm:p-5">
        <div className="flex min-w-max items-center gap-1.5 sm:gap-2">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="flex items-center gap-1.5 sm:gap-2">
                <div className="flex w-20 flex-col items-center gap-1.5 text-center sm:w-24">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-12 sm:w-12 ${step.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="text-[11px] font-medium leading-tight text-foreground">
                    {step.title}
                  </p>
                </div>
                {index < STEPS.length - 1 && <div className="h-px w-4 shrink-0 bg-border sm:w-6" />}
              </div>
            );
          })}
        </div>
      </div>

      <ol className="relative flex flex-col gap-6 border-l-2 border-dashed border-border pl-8 sm:pl-10">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="relative">
              <span
                className={`absolute -left-12.5 top-0 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-4 ring-background sm:-left-14.5 sm:h-10 sm:w-10 ${step.tone}`}
              >
                {index + 1}
              </span>
              <div className="rounded-2xl border border-border bg-background p-4 shadow-sm sm:p-5">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-primary" />
                  <h2 className="font-heading text-base text-foreground">{step.title}</h2>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
                {step.images && step.images.length > 0 && <StepImages images={step.images} />}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-muted/30 p-5 text-center sm:p-6">
        <p className="text-sm text-muted-foreground">
          {t(
            "Dengan menekan tombol di bawah, kamu menyatakan sudah membaca dan memahami pedoman mekanisme bimbingan di atas.",
          )}
        </p>
        <AcknowledgeButton next={destination} />
      </div>
    </div>
  );
}
