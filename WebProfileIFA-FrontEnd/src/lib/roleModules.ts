import { msg } from "@/i18n/translate";

// Mirrors src/roles/module-keys.ts (MODULES) in the backend repo and
// src/layout/AppSidebar.tsx's real nav groups/items. Kept in sync by hand —
// the two repos don't share a package, and every other admin type
// (AdminCourse, etc.) is already independently redefined per repo the same
// way.
export type ModuleCategory = "Akademik" | "Konten Website" | "SEO & Situs" | "Pengguna & Sistem";

export type ModuleDefinition = {
  key: string;
  label: string;
  description: string;
  category: ModuleCategory;
};

export const MODULE_CATEGORIES: ModuleCategory[] = [
  "Akademik",
  "Konten Website",
  "SEO & Situs",
  "Pengguna & Sistem",
];

export const ROLE_MODULES: ModuleDefinition[] = [
  {
    key: "courses",
    label: msg("Mata Kuliah"),
    description: msg("Kelola data mata kuliah dan materi perkuliahan."),
    category: "Akademik",
  },
  {
    key: "schedule",
    label: msg("Jadwal"),
    description: msg("Lihat dan kelola jadwal kuliah serta sesi bimbingan."),
    category: "Akademik",
  },
  {
    key: "bimbingan",
    label: msg("Bimbingan"),
    description: msg("Kelola data bimbingan tugas akhir dan logbook mahasiswa."),
    category: "Akademik",
  },
  {
    key: "chatbot-perwalian",
    label: msg("Chatbot Perwalian"),
    description: msg("Kelola dokumen dan pengaturan chatbot perwalian."),
    category: "Akademik",
  },
  {
    key: "chatbot-penjaminan-mutu",
    label: msg("Chatbot Penjaminan Mutu"),
    description: msg("Kelola dokumen dan pengaturan chatbot penjaminan mutu."),
    category: "Akademik",
  },
  {
    key: "announcements",
    label: msg("Pengumuman"),
    description: msg("Kelola pengumuman untuk mahasiswa bimbingan."),
    category: "Akademik",
  },
  {
    key: "laporan",
    label: msg("Laporan"),
    description: msg("Lihat dan tindak lanjuti laporan dari mahasiswa."),
    category: "Akademik",
  },
  {
    key: "posts",
    label: msg("Artikel"),
    description: msg("Kelola artikel berita dan informasi di situs publik."),
    category: "Konten Website",
  },
  {
    key: "taxonomy",
    label: msg("Kategori & Tag"),
    description: msg("Kelola kategori dan tag konten."),
    category: "Konten Website",
  },
  {
    key: "comments",
    label: msg("Komentar"),
    description: msg("Moderasi komentar pada konten."),
    category: "Konten Website",
  },
  {
    key: "subscribers",
    label: msg("Subscriber Blog"),
    description: msg("Kelola daftar subscriber newsletter blog, broadcast, dan pengaturannya."),
    category: "Konten Website",
  },
  {
    key: "media",
    label: msg("Pustaka Media"),
    description: msg("Kelola media (gambar, dokumen) yang diunggah."),
    category: "Konten Website",
  },
  {
    key: "messages",
    label: msg("Pesan"),
    description: msg("Lihat pesan yang masuk lewat formulir kontak."),
    category: "Konten Website",
  },
  {
    key: "projects",
    label: msg("Proyek"),
    description: msg("Kelola daftar proyek yang ditampilkan di situs publik."),
    category: "Konten Website",
  },
  {
    key: "education",
    label: msg("Pendidikan"),
    description: msg("Kelola riwayat pendidikan yang ditampilkan di profil."),
    category: "Konten Website",
  },
  {
    key: "experience",
    label: msg("Pengalaman"),
    description: msg("Kelola riwayat pengalaman kerja/organisasi."),
    category: "Konten Website",
  },
  {
    key: "skills",
    label: msg("Minat"),
    description: msg("Kelola daftar keahlian/minat yang ditampilkan di profil."),
    category: "Konten Website",
  },
  {
    key: "certifications",
    label: msg("Sertifikasi"),
    description: msg("Kelola daftar sertifikasi yang ditampilkan di profil."),
    category: "Konten Website",
  },
  {
    key: "seo",
    label: msg("SEO"),
    description: msg("Kelola pengaturan SEO situs."),
    category: "SEO & Situs",
  },
  {
    key: "site-settings",
    label: msg("Pengaturan Situs"),
    description: msg("Kelola pengaturan umum tampilan situs publik."),
    category: "SEO & Situs",
  },
  {
    key: "site-users",
    label: msg("Pengguna & Akses"),
    description: msg("Kelola keamanan akun dan sesi login admin."),
    category: "Pengguna & Sistem",
  },
  {
    key: "settings",
    label: msg("Pengaturan"),
    description: msg("Kelola pengaturan akun admin."),
    category: "Pengguna & Sistem",
  },
  {
    key: "roles",
    label: msg("Role & Hak Akses"),
    description: msg("Atur role dan hak akses modul/upload."),
    category: "Pengguna & Sistem",
  },
  {
    key: "activity-logs",
    label: msg("Log Aktivitas"),
    description: msg("Lihat riwayat aktivitas pengguna."),
    category: "Pengguna & Sistem",
  },
];

// Mirrors src/roles/upload-extensions.ts (ALLOWED_UPLOAD_EXTENSIONS).
export const ROLE_UPLOAD_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "md",
  "txt",
  "zip",
] as const;
