"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  History,
  KanbanSquare,
  ClipboardCheck,
  FileText,
  FolderCheck,
  ShieldCheck,
  Flag,
  UserCircle,
  Settings2,
  BookOpen,
} from "lucide-react";
import { AcademicBanner } from "@/components/academic-header/AcademicBanner";
import { useLocale, useT } from "@/i18n/client";
import { useStudentScheme } from "./StudentSchemeContext";
const sections = {
  "papan-tugas": {
    icon: KanbanSquare,
    description: [
      "Kelola target dan aktivitas tugas akhir secara visual dengan drag-and-drop seperti Trello.",
      "Manage your thesis tasks and milestones visually with a Trello-style drag-and-drop board.",
    ],
  },
  jadwal: {
    icon: CalendarDays,
    description: [
      "Pilih jadwal bimbingan dengan dosen dan waktu yang tersedia.",
      "Choose a supervision session with your lecturer at an available time.",
    ],
  },
  riwayat: {
    icon: History,
    description: [
      "Catat progres setiap sesi dan lihat riwayat bimbingan Anda.",
      "Record your progress and review your supervision history.",
    ],
  },
  logbook: {
    icon: ClipboardCheck,
    description: [
      "Kelola logbook dan dokumen persetujuan bimbingan Anda.",
      "Manage your supervision logbooks and approval documents.",
    ],
  },
  dokumen: {
    icon: FileText,
    description: [
      "Kelola dokumen tugas akhir dan tautan berkas Anda.",
      "Manage your thesis documents and file links.",
    ],
  },
  "dokumen-bap": {
    icon: FolderCheck,
    description: [
      "Lihat dan kelola dokumen BAP sidang akhir Anda.",
      "View and manage your final examination reports.",
    ],
  },
  plagiarisme: {
    icon: ShieldCheck,
    description: [
      "Ajukan pengecekan plagiarisme dan pantau hasilnya.",
      "Request a plagiarism check and monitor its results.",
    ],
  },
  lapor: {
    icon: Flag,
    description: [
      "Sampaikan saran atau kendala selama menggunakan sistem.",
      "Share feedback or report a problem with the system.",
    ],
  },
  profil: {
    icon: UserCircle,
    description: [
      "Perbarui profil dan informasi tugas akhir Anda.",
      "Update your profile and thesis information.",
    ],
  },
  pengaturan: {
    icon: Settings2,
    description: [
      "Kelola preferensi akun, notifikasi, dan keamanan Anda.",
      "Manage account preferences, notifications, and security.",
    ],
  },
  panduan: {
    icon: BookOpen,
    description: [
      "Pelajari alur dan ketentuan bimbingan tugas akhir.",
      "Learn about the thesis supervision process and requirements.",
    ],
  },
};
export function StudentPageHeader({
  title,
  description,
  scheme: override,
}: { title: ReactNode; description?: ReactNode; scheme?: string }) {
  const pathname = usePathname();
  const lang = useLocale() === "en" ? 1 : 0;
  const t = useT();
  const currentScheme = useStudentScheme();
  const section = pathname.split("/")[2] as keyof typeof sections;
  const info = sections[section] ?? sections.jadwal;
  const Icon = info.icon;
  return (
    <AcademicBanner
      title={title}
      description={description ?? info.description[lang]}
      icon={<Icon />}
      dashboardHref="/dashboard-mahasiswa"
      tone="blue"
      kind="student"
      breadcrumb={<span>{t("Skema {scheme}", { scheme: t(override ?? currentScheme) })}</span>}
    />
  );
}
