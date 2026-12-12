"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  ShieldCheck,
  Settings2,
  FileText,
  FolderOpen,
  MessageSquare,
  Users,
  ChartNoAxesCombined,
  Database,
  type LucideIcon,
} from "lucide-react";
import { useLocale } from "@/i18n/client";
import { AcademicBanner } from "@/components/academic-header/AcademicBanner";

type Section = {
  label: [string, string];
  category: [string, string];
  description: [string, string];
  icon: LucideIcon;
};
const academic: [string, string] = ["Akademik", "Academic"];
const content: [string, string] = ["Konten website", "Website content"];
const system: [string, string] = ["Sistem", "System"];
const sections: Record<string, Section> = {
  courses: {
    label: ["Mata Kuliah", "Courses"],
    category: academic,
    icon: GraduationCap,
    description: [
      "Kelola daftar mata kuliah, materi, dan status publikasi dengan lebih mudah.",
      "Manage courses, learning materials, and publication status in one place.",
    ],
  },
  schedule: {
    label: ["Jadwal", "Schedule"],
    category: academic,
    icon: CalendarDays,
    description: [
      "Atur jadwal perkuliahan, bimbingan, dan kegiatan akademik Anda.",
      "Organize classes, supervision sessions, and academic activities.",
    ],
  },
  bimbingan: {
    label: ["Bimbingan", "Supervision"],
    category: academic,
    icon: GraduationCap,
    description: [
      "Kelola mahasiswa, dokumen, dan perkembangan bimbingan tugas akhir.",
      "Manage students, documents, and thesis supervision progress.",
    ],
  },
  "chatbot-perwalian": {
    label: ["Chatbot Perwalian", "Academic Advising Chatbot"],
    category: academic,
    icon: MessageSquare,
    description: [
      "Kelola asisten perwalian, akses mahasiswa, dan dokumen acuan.",
      "Manage the advising assistant, student access, and reference documents.",
    ],
  },
  "chatbot-penjaminan-mutu": {
    label: ["Chatbot Penjaminan Mutu", "Quality Assurance Chatbot"],
    category: academic,
    icon: ShieldCheck,
    description: [
      "Kelola asisten AI dan referensi standar mutu pendidikan.",
      "Manage the AI assistant and education quality references.",
    ],
  },
  announcements: {
    label: ["Pengumuman", "Announcements"],
    category: academic,
    icon: MessageSquare,
    description: [
      "Sampaikan informasi terbaru kepada mahasiswa bimbingan.",
      "Share the latest information with your supervised students.",
    ],
  },
  laporan: {
    label: ["Laporan", "Reports"],
    category: academic,
    icon: FileText,
    description: [
      "Tinjau masukan, saran fitur, dan laporan dari mahasiswa.",
      "Review student feedback, feature requests, and reports.",
    ],
  },
  posts: {
    label: ["Artikel", "Posts"],
    category: content,
    icon: FileText,
    description: [
      "Tulis, sunting, dan kelola publikasi artikel di website Anda.",
      "Write, edit, and manage articles published on your website.",
    ],
  },
  taxonomy: {
    label: ["Kategori & Tag", "Categories & Tags"],
    category: content,
    icon: FolderOpen,
    description: [
      "Susun kategori dan tag agar konten lebih mudah ditemukan.",
      "Organize categories and tags to make content easier to find.",
    ],
  },
  comments: {
    label: ["Komentar", "Comments"],
    category: content,
    icon: MessageSquare,
    description: [
      "Tinjau dan moderasi percakapan pembaca di website Anda.",
      "Review and moderate reader discussions on your website.",
    ],
  },
  subscribers: {
    label: ["Subscriber Blog", "Blog Subscribers"],
    category: content,
    icon: Users,
    description: [
      "Pantau daftar subscriber artikel, statistik blog terkait, broadcast, dan pengaturan langganan.",
      "Manage article subscribers, related blog metrics, broadcasts, and subscription settings.",
    ],
  },
  media: {
    label: ["Pustaka Media", "Media Library"],
    category: content,
    icon: FolderOpen,
    description: [
      "Kelola gambar, dokumen, dan berkas pendukung website.",
      "Manage images, documents, and supporting website files.",
    ],
  },
  messages: {
    label: ["Pesan", "Messages"],
    category: content,
    icon: MessageSquare,
    description: [
      "Baca dan tindak lanjuti pesan yang masuk melalui website.",
      "Read and follow up on messages received through your website.",
    ],
  },
  projects: {
    label: ["Proyek", "Projects"],
    category: content,
    icon: FolderOpen,
    description: [
      "Kelola portofolio proyek, deskripsi, dan status publikasinya.",
      "Manage portfolio projects, descriptions, and publication status.",
    ],
  },
  about: {
    label: ["Tentang Saya", "About Me"],
    category: content,
    icon: Users,
    description: [
      "Perbarui profil dan informasi yang tampil di halaman Tentang Saya.",
      "Update your profile and the information on your About Me page.",
    ],
  },
  education: {
    label: ["Pendidikan", "Education"],
    category: content,
    icon: GraduationCap,
    description: [
      "Kelola riwayat pendidikan dan informasi akademik Anda.",
      "Manage your education history and academic information.",
    ],
  },
  experience: {
    label: ["Pengalaman", "Experience"],
    category: content,
    icon: BookOpen,
    description: [
      "Kelola pengalaman profesional, pencapaian, dan peran Anda.",
      "Manage your professional experience, achievements, and roles.",
    ],
  },
  skills: {
    label: ["Keahlian", "Skills"],
    category: content,
    icon: BookOpen,
    description: [
      "Perbarui bidang keahlian dan kompetensi profesional Anda.",
      "Update your areas of expertise and professional skills.",
    ],
  },
  certifications: {
    label: ["Sertifikasi", "Certifications"],
    category: content,
    icon: ShieldCheck,
    description: [
      "Kelola sertifikasi, penerbit, dan informasi kredensial Anda.",
      "Manage certifications, issuers, and credential information.",
    ],
  },
  seo: {
    label: ["SEO", "SEO"],
    category: ["Website", "Website"],
    icon: ChartNoAxesCombined,
    description: [
      "Atur visibilitas website dan informasi untuk mesin pencari.",
      "Configure website visibility and search engine information.",
    ],
  },
  "site-settings": {
    label: ["Pengaturan Website", "Site Settings"],
    category: ["Website", "Website"],
    icon: Settings2,
    description: [
      "Sesuaikan identitas, tampilan, dan pengaturan umum website.",
      "Customize your website identity, appearance, and general settings.",
    ],
  },
  "site-users": {
    label: ["Keamanan & Akses", "Security & Access"],
    category: system,
    icon: ShieldCheck,
    description: [
      "Kelola pengguna, hak akses, dan keamanan sistem Anda.",
      "Manage users, access permissions, and system security.",
    ],
  },
  roles: {
    label: ["Peran & Hak Akses", "Roles & Permissions"],
    category: system,
    icon: Users,
    description: [
      "Atur peran pengguna dan izin untuk setiap bagian sistem.",
      "Configure user roles and permissions for each area of the system.",
    ],
  },
  "backup-restore": {
    label: ["Backup & Restore", "Backup & Restore"],
    category: system,
    icon: Database,
    description: [
      "Kelola pencadangan dan pemulihan data aplikasi Anda.",
      "Manage backups and restore your application data.",
    ],
  },
  settings: {
    label: ["Pengaturan", "Settings"],
    category: system,
    icon: Settings2,
    description: [
      "Kelola akun, preferensi, dan keamanan akses Anda.",
      "Manage your account, preferences, and access security.",
    ],
  },
  "activity-logs": {
    label: ["Log Aktivitas", "Activity Logs"],
    category: system,
    icon: FileText,
    description: [
      "Pantau aktivitas admin, perubahan data, dan akses sistem.",
      "Monitor administrator activity, data changes, and system access.",
    ],
  },
};
export function AdminPageHeader({
  title,
  description,
  icon,
  section,
}: { title: ReactNode; description?: ReactNode; icon?: ReactNode; section?: string }) {
  const pathname = usePathname();
  const lang = useLocale() === "en" ? 1 : 0;
  const info = sections[section ?? pathname.split("/")[2]] ?? sections.courses;
  const Icon = info.icon;
  return (
    <AcademicBanner
      title={title}
      description={description ?? info.description[lang]}
      icon={icon ?? <Icon />}
      dashboardHref="/admin-ifa"
      breadcrumb={
        <>
          <span>{info.category[lang]}</span>
          <span aria-hidden="true">/</span>
          <span>{info.label[lang]}</span>
        </>
      }
    />
  );
}
