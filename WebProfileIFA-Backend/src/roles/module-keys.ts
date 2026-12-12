// Mirrors the admin sidebar's groups and items (src/layout/AppSidebar.tsx in
// the frontend repo). Kept in sync by hand — the two repos don't share a
// package, and every other admin-facing type is already independently
// redefined per repo the same way. Bimbingan's sub-pages (mahasiswa, jadwal,
// logbook, permintaan, persetujuan, plagiarisme, aktivitas, dokumen-bap)
// collapse into a single "bimbingan" key rather than one each.
export type ModuleCategory =
  'Akademik' | 'Konten Website' | 'SEO & Situs' | 'Pengguna & Sistem';

export type ModuleDefinition = {
  key: string;
  label: string;
  description: string;
  category: ModuleCategory;
};

export const MODULES: readonly ModuleDefinition[] = [
  // Akademik
  {
    key: 'courses',
    label: 'Mata Kuliah',
    description: 'Kelola data mata kuliah dan materi perkuliahan.',
    category: 'Akademik',
  },
  {
    key: 'schedule',
    label: 'Jadwal',
    description: 'Lihat dan kelola jadwal kuliah serta sesi bimbingan.',
    category: 'Akademik',
  },
  {
    key: 'bimbingan',
    label: 'Bimbingan',
    description: 'Kelola data bimbingan tugas akhir dan logbook mahasiswa.',
    category: 'Akademik',
  },
  {
    key: 'chatbot-perwalian',
    label: 'Chatbot Perwalian',
    description: 'Kelola dokumen dan pengaturan chatbot perwalian.',
    category: 'Akademik',
  },
  {
    key: 'chatbot-penjaminan-mutu',
    label: 'Chatbot Penjaminan Mutu',
    description: 'Kelola dokumen dan pengaturan chatbot penjaminan mutu.',
    category: 'Akademik',
  },
  {
    key: 'announcements',
    label: 'Pengumuman',
    description: 'Kelola pengumuman untuk mahasiswa bimbingan.',
    category: 'Akademik',
  },
  {
    key: 'laporan',
    label: 'Laporan',
    description: 'Lihat dan tindak lanjuti laporan dari mahasiswa.',
    category: 'Akademik',
  },
  // Konten Website
  {
    key: 'posts',
    label: 'Artikel',
    description: 'Kelola artikel berita dan informasi di situs publik.',
    category: 'Konten Website',
  },
  {
    key: 'taxonomy',
    label: 'Kategori & Tag',
    description: 'Kelola kategori dan tag konten.',
    category: 'Konten Website',
  },
  {
    key: 'comments',
    label: 'Komentar',
    description: 'Moderasi komentar pada konten.',
    category: 'Konten Website',
  },
  {
    key: 'subscribers',
    label: 'Subscriber Blog',
    description:
      'Kelola daftar subscriber newsletter blog, broadcast, dan pengaturannya.',
    category: 'Konten Website',
  },
  {
    key: 'media',
    label: 'Pustaka Media',
    description: 'Kelola media (gambar, dokumen) yang diunggah.',
    category: 'Konten Website',
  },
  {
    key: 'messages',
    label: 'Pesan',
    description: 'Lihat pesan yang masuk lewat formulir kontak.',
    category: 'Konten Website',
  },
  {
    key: 'projects',
    label: 'Proyek',
    description: 'Kelola daftar proyek yang ditampilkan di situs publik.',
    category: 'Konten Website',
  },
  {
    key: 'education',
    label: 'Pendidikan',
    description: 'Kelola riwayat pendidikan yang ditampilkan di profil.',
    category: 'Konten Website',
  },
  {
    key: 'experience',
    label: 'Pengalaman',
    description: 'Kelola riwayat pengalaman kerja/organisasi.',
    category: 'Konten Website',
  },
  {
    key: 'skills',
    label: 'Minat',
    description: 'Kelola daftar keahlian/minat yang ditampilkan di profil.',
    category: 'Konten Website',
  },
  {
    key: 'certifications',
    label: 'Sertifikasi',
    description: 'Kelola daftar sertifikasi yang ditampilkan di profil.',
    category: 'Konten Website',
  },
  // SEO & Situs
  {
    key: 'seo',
    label: 'SEO',
    description: 'Kelola pengaturan SEO situs.',
    category: 'SEO & Situs',
  },
  {
    key: 'site-settings',
    label: 'Pengaturan Situs',
    description: 'Kelola pengaturan umum tampilan situs publik.',
    category: 'SEO & Situs',
  },
  // Pengguna & Sistem
  {
    key: 'site-users',
    label: 'Pengguna & Akses',
    description: 'Kelola keamanan akun dan sesi login admin.',
    category: 'Pengguna & Sistem',
  },
  {
    key: 'settings',
    label: 'Pengaturan',
    description: 'Kelola pengaturan akun admin.',
    category: 'Pengguna & Sistem',
  },
  {
    key: 'roles',
    label: 'Role & Hak Akses',
    description: 'Atur role dan hak akses modul/upload.',
    category: 'Pengguna & Sistem',
  },
  {
    key: 'activity-logs',
    label: 'Log Aktivitas',
    description: 'Lihat riwayat aktivitas pengguna.',
    category: 'Pengguna & Sistem',
  },
] as const;

export const MODULE_KEYS = MODULES.map((m) => m.key);
export type ModuleKey = (typeof MODULE_KEYS)[number];
