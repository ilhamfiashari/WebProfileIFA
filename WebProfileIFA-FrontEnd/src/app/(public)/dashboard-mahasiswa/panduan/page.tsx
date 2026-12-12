import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import { getT } from "@/i18n/server";
import type { TFunction } from "@/i18n/translate";
import type { DriveStep } from "driver.js";
import {
  Bell,
  Calendar,
  CalendarClock,
  Check,
  ChevronRight,
  ClipboardCheck,
  FileSignature,
  FileText,
  FolderCheck,
  GraduationCap,
  Mail,
  MousePointerClick,
  ScrollText,
  Send,
  ShieldCheck,
  TrendingUp,
  UserCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PageTour } from "../_components/PageTour";
import {
  ChecklistIllustration,
  FlowIllustration,
  FormIllustration,
  SimilarityIllustration,
  StatusLegendIllustration,
} from "../_components/guide-illustrations";

type StepImage = { src: string; width: number; height: number; alt: string; caption: string };

type Step = {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  images?: StepImage[];
  /** Drawn diagram/mock-up shown under the description (and any screenshots). */
  illustration?: React.ReactNode;
  tone: string;
};

function buildSteps(t: TFunction): Step[] {
  return [
    {
      icon: Calendar,
      title: t("Login & cek jadwal"),
      description: (
        <>
          {t("Buka")}{" "}
          <a
            href="https://ilhamfirmanashari.my.id/dashboard-mahasiswa"
            className="font-semibold text-primary hover:underline"
          >
            {t("Dashboard Mahasiswa")}
          </a>{" "}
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
          <Link
            href="/dashboard-mahasiswa/jadwal"
            className="font-semibold text-primary hover:underline"
          >
            {t("Jadwal Bimbingan")}
          </Link>
          .{" "}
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
      description: t(
        "Jadwal bimbingan yang tampil hanya untuk 7 hari ke depan dari hari ini (contoh: hari ini 6 September, maka jadwal terbuka sampai 13 September).",
      ),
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
      description: (
        <>
          {t("Setelah jadwal dipilih, buka menu")}{" "}
          <Link
            href="/dashboard-mahasiswa/riwayat"
            className="font-semibold text-primary hover:underline"
          >
            {t("Riwayat Bimbingan")}
          </Link>{" "}
          {t(
            "lalu isi form Catat progress baru: pilih tanggal bimbingan (hanya tanggal yang sudah kamu daftarkan), tulis topik / catatan progress, pilih kategori dokumen (Bab I–V), dan tempel link Google Drive dokumennya. File tambahan bersifat opsional (PDF atau DOCX, maks. 1MB).",
          )}
          <br />
          <br />
          {t(
            "Progress TA naik 20% setiap Bab (I-V) yang statusnya sudah disetujui dosen pembimbing — bukan sekadar diunggah.",
          )}
        </>
      ),
      illustration: (
        <>
          <FormIllustration
            title={t("Catat progress baru")}
            fields={[
              {
                label: t("Tanggal bimbingan"),
                value: t("Pilih dari jadwal yang sudah terdaftar"),
                required: true,
              },
              {
                label: t("Topik / catatan progress"),
                value: t("Apa yang sudah dikerjakan sejak bimbingan terakhir..."),
                required: true,
                tall: true,
              },
              { label: t("Kategori Dokumen"), value: t("Bab I - Pendahuluan"), required: true },
              {
                label: t("Link Google Drive"),
                value: t("https://drive.google.com/..."),
                required: true,
              },
            ]}
            button={t("Simpan progress")}
            note={t("Gambaran form pengisian riwayat — isian bertanda * wajib diisi.")}
          />
          <StatusLegendIllustration
            items={[
              {
                label: t("Menunggu"),
                detail: t("Sudah kamu kirim, belum ditinjau dosen."),
                tone: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
                dot: "bg-blue-500",
              },
              {
                label: t("Perlu Revisi"),
                detail: t("Dosen meminta perbaikan — baca catatan dosen, lalu perbaiki."),
                tone: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
                dot: "bg-amber-500",
              },
              {
                label: t("Disetujui"),
                detail: t("Diterima dosen — bab ini menambah 20% progress TA."),
                tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
                dot: "bg-emerald-500",
              },
            ]}
          />
        </>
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
      icon: FileText,
      title: t("Unggah dokumen Tugas Akhir"),
      description: (
        <>
          {t("Draft dokumen bisa kamu kumpulkan di menu")}{" "}
          <Link
            href="/dashboard-mahasiswa/dokumen"
            className="font-semibold text-primary hover:underline"
          >
            {t("Dokumen Tugas Akhir")}
          </Link>
          {t(
            ": tekan Unggah Dokumen, pilih kategori, beri judul (opsional), lalu tempel link Google Drive. Pastikan link dapat diakses oleh dosen pembimbing (bukan private), dan status dokumen akan diperbarui dosen setelah direview.",
          )}
        </>
      ),
      illustration: (
        <FlowIllustration
          steps={[
            {
              icon: FileText,
              title: t("Siapkan dokumen"),
              detail: t("Nama file jelas, sesuai template dan pedoman TA"),
              tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
            },
            {
              icon: Send,
              title: t("Bagikan link Drive"),
              detail: t("Atur akses agar dosen pembimbing bisa membuka"),
              tone: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
            },
            {
              icon: ClipboardCheck,
              title: t("Unggah di dashboard"),
              detail: t("Kategori + judul + link Google Drive"),
              tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
            },
            {
              icon: Check,
              title: t("Dosen mereview"),
              detail: t("Status: Menunggu, Perlu Revisi, atau Disetujui"),
              tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
            },
          ]}
        />
      ),
      tone: "bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400",
    },
    {
      icon: UserCircle,
      title: t("Lengkapi profil & tanda tangan"),
      description: (
        <>
          {t("Buka menu")}{" "}
          <Link
            href="/dashboard-mahasiswa/profil"
            className="font-semibold text-primary hover:underline"
          >
            {t("Profil")}
          </Link>{" "}
          {t(
            "dan pastikan judul Tugas Akhir sudah terisi. Unggah tanda tangan kamu di sana (file PNG/JPG maks. 1 MB, atau gambar langsung di layar) — tanda tangan ini akan dibubuhkan otomatis pada surat persetujuan.",
          )}
        </>
      ),
      illustration: (
        <ChecklistIllustration
          title={t("Yang perlu ada di Profil")}
          items={[
            {
              label: t("Judul Tugas Akhir"),
              detail: t("Dipakai di logbook dan surat persetujuan"),
              ok: true,
            },
            {
              label: t("Tanda tangan"),
              detail: t("Unggah file atau gambar langsung di layar"),
              ok: true,
            },
          ]}
          note={t("Tanpa tanda tangan di profil, surat persetujuan belum bisa diajukan.")}
        />
      ),
      tone: "bg-teal-100 text-teal-600 dark:bg-teal-950 dark:text-teal-400",
    },
    {
      icon: ClipboardCheck,
      title: t("Ajukan logbook bimbingan"),
      description: (
        <>
          {t("Di menu")}{" "}
          <Link
            href="/dashboard-mahasiswa/logbook"
            className="font-semibold text-primary hover:underline"
          >
            {t("Logbook Bimbingan")}
          </Link>{" "}
          {t(
            "logbook baru bisa diajukan setelah minimal 2 riwayat bimbingan tercatat. Cek dulu Checklist Validasi Logbook, tulis catatan untuk dosen (opsional), lalu tekan Ajukan Logbook ke Dosen. Setelah dosen menyetujui, logbook terbit dalam bentuk PDF yang bisa kamu unduh.",
          )}
        </>
      ),
      illustration: (
        <>
          <FlowIllustration
            steps={[
              {
                icon: FileText,
                title: t("Catatan Bimbingan"),
                detail: t("Sesi bimbingan tercatat dalam riwayat"),
                tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              },
              {
                icon: Send,
                title: t("Ajukan ke Dosen"),
                detail: t("Kirim logbook untuk divalidasi"),
                tone: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
              },
              {
                icon: ClipboardCheck,
                title: t("Review Dosen"),
                detail: t("Dosen memeriksa dan menyetujui"),
                tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
              },
              {
                icon: FileText,
                title: t("PDF Terbit"),
                detail: t("Logbook diterbitkan dalam format PDF"),
                tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
              },
            ]}
          />
          <ChecklistIllustration
            title={t("Checklist Validasi Logbook")}
            items={[
              {
                label: t("Minimal sesi bimbingan terpenuhi"),
                detail: t("2 dari minimal 2 sesi"),
                ok: true,
              },
              {
                label: t("Semua sesi memiliki catatan"),
                detail: t("Tidak ada sesi kosong"),
                ok: true,
              },
              { label: t("Data Tugas Akhir lengkap"), detail: t("Judul TA sudah diisi"), ok: true },
              {
                label: t("Status review sesi"),
                detail: t("Sebagian sesi masih menunggu review dosen"),
                ok: false,
              },
            ]}
            note={t("Contoh checklist — baris merah artinya masih perlu dilengkapi.")}
          />
        </>
      ),
      tone: "bg-lime-100 text-lime-600 dark:bg-lime-950 dark:text-lime-400",
    },
    {
      icon: FileSignature,
      title: t("Surat persetujuan seminar & sidang"),
      description: (
        <>
          {t("Dari halaman Logbook, tekan")} <strong>{t("Buat Surat Persetujuan")}</strong>{" "}
          {t(
            "lalu pilih jenis dokumen: Persetujuan Seminar Proposal atau Persetujuan Sidang Akhir. Syaratnya: data mahasiswa lengkap, data pembimbing tersedia, tanda tangan tersimpan di profil, serta — untuk seminar proposal — logbook sudah memenuhi minimal 2 sesi, atau — untuk sidang akhir — seminar proposal sudah dilaksanakan.",
          )}
        </>
      ),
      illustration: (
        <FlowIllustration
          steps={[
            {
              icon: ClipboardCheck,
              title: t("Data & Syarat"),
              detail: t("Periksa data diri dan data bimbingan"),
              tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
            },
            {
              icon: FileText,
              title: t("Preview Surat"),
              detail: t("Tinjau isi surat sebelum diterbitkan"),
              tone: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
            },
            {
              icon: FileSignature,
              title: t("Terbitkan PDF"),
              detail: t("Ajukan dokumen persetujuan untuk divalidasi dosen"),
              tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
            },
          ]}
        />
      ),
      tone: "bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400",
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
      icon: ShieldCheck,
      title: t("Cek plagiarisme (Turnitin) & dokumen BAP"),
      description: (
        <>
          {t("Menjelang sidang akhir, buka menu")}{" "}
          <Link
            href="/dashboard-mahasiswa/plagiarisme"
            className="font-semibold text-primary hover:underline"
          >
            {t("Cek Plagiarisme")}
          </Link>{" "}
          {t(
            "dan isi pengajuan: link folder Drive TA, tanggal sidang akhir, dan unggah dokumen BAP Sidang Akhir (PDF, maks. 1MB). Pastikan dokumen sudah final atau mendekati final. Dosen pembimbing akan mengisi nilai similarity dari hasil Turnitin; setelah disetujui, surat Turnitin tervalidasi bisa kamu unduh. Dokumen BAP yang kamu lampirkan tersimpan di menu Dokumen BAP.",
          )}
        </>
      ),
      illustration: (
        <>
          <FlowIllustration
            steps={[
              {
                icon: FolderCheck,
                title: t("Isi Pengajuan"),
                detail: t("Lengkapi data dan unggah dokumen"),
                tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              },
              {
                icon: ShieldCheck,
                title: t("Review Dosen"),
                detail: t("Dosen meninjau hasil Turnitin"),
                tone: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
              },
              {
                icon: Check,
                title: t("Validasi"),
                detail: t("Hasil disetujui atau direvisi"),
                tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
              },
              {
                icon: FileText,
                title: t("Surat Terbit"),
                detail: t("Unduh surat Turnitin tervalidasi"),
                tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
              },
            ]}
          />
          <SimilarityIllustration
            limit={25}
            limitLabel={t("Batas ≤ 25%")}
            goodLabel={t("Aman")}
            reviseLabel={t("Kemungkinan diminta revisi")}
            caption={t(
              "Batas similarity yang direkomendasikan untuk Skripsi/Tugas Akhir — dapat berbeda sesuai kebijakan program studi.",
            )}
          />
        </>
      ),
      tone: "bg-cyan-100 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400",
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

export default async function PanduanPage() {
  const { t, locale } = await getT();
  const STEPS = buildSteps(t);

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=panduan-tracker]",
      popover: {
        title: t("Peta alur bimbingan"),
        description: t(
          "Ini peta singkat semua tahap bimbingan TA. Geser ke samping kalau layarnya sempit.",
        ),
      },
    },
    {
      element: "[data-tour=panduan-detail]",
      popover: {
        title: t("Detail tiap tahap"),
        description: t(
          "Penjelasan lengkap tiap tahap, lengkap dengan tangkapan layar nyata, ada di daftar ini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Panduan Mekanisme Bimbingan")}</>}
        description={
          <>
            {t(
              "Alur singkat cara kerja bimbingan tugas akhir semester ini — dari memilih jadwal sampai progress TA kamu.",
            )}
          </>
        }
      />
      <PageTour pageKey="panduan" steps={tourSteps} />

      {locale !== "id" && (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
          {t(
            "Catatan: tangkapan layar di panduan ini masih menampilkan antarmuka berbahasa Indonesia.",
          )}
        </p>
      )}

      <div
        className="overflow-x-auto rounded-2xl border border-border bg-muted/30 p-4 sm:p-5"
        data-tour="panduan-tracker"
      >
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
                {index < STEPS.length - 1 && (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <ol
        className="relative flex flex-col gap-6 border-l-2 border-dashed border-border pl-8 sm:pl-10"
        data-tour="panduan-detail"
      >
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
                {step.illustration}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
