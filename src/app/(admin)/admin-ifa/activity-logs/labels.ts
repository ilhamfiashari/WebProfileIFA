import { msg } from "@/i18n/translate";

export type ActivityItem = {
  id: string;
  category: string;
  action: string;
  actor: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
  success: boolean;
  ipAddress: string | null;
  browser: string | null;
  os: string | null;
  userAgent: string | null;
  createdAt: string;
  location?: string | null;
};

export type ActivityCounts = {
  total: number;
  loginSuccess: number;
  loginFailed: number;
  dataChanges: number;
};

export type ActivityResponse = {
  items: ActivityItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: { current: ActivityCounts; previous: ActivityCounts };
  actors: string[];
  actions: string[];
};

export const TABS = [
  { key: "", label: msg("Semua Aktivitas") },
  { key: "auth", label: msg("Login & Logout") },
  { key: "content", label: msg("Konten") },
  { key: "academic", label: msg("Akademik") },
  { key: "settings", label: msg("Pengaturan") },
  { key: "security", label: msg("Keamanan") },
] as const;

/** Fixed sentences for the events that aren't "<verb> <record>". */
export const ACTION_LABELS: Record<string, string> = {
  "auth.login_success": msg("Login berhasil"),
  "auth.login_failed": msg("Login gagal"),
  "auth.logout": msg("Logout"),
  "security.mfa_failed": msg("Verifikasi MFA gagal"),
  "security.password_changed": msg("Ubah password"),
  "security.password_reset": msg("Reset password"),
  "security.mfa_method_changed": msg("Ubah metode MFA"),
  "security.passkey_added": msg("Tambah passkey"),
  "security.passkey_removed": msg("Hapus passkey"),
  "security.session_revoked": msg("Akhiri sesi"),
  "security.sessions_revoked": msg("Akhiri semua sesi lain"),
  "security.step_up_failed": msg("Verifikasi ulang gagal"),
  "security.recovery_code_used": msg("Pakai kode pemulihan"),
  "security.recovery_codes_generated": msg("Buat kode pemulihan"),
  "security.security_alerts_disabled": msg("Matikan email peringatan keamanan"),
  "activityLog.exported": msg("Export log"),
  "schedule.seatModeSwitched": msg("Mengganti mode bimbingan"),
};

export const VERB_LABELS: Record<string, string> = {
  created: msg("Tambah"),
  updated: msg("Ubah"),
  deleted: msg("Hapus"),
  approved: msg("Setujui"),
  rejected: msg("Tolak"),
  decided: msg("Putuskan"),
  reviewed: msg("Tinjau"),
  completed: msg("Selesaikan"),
  reopened: msg("Buka kembali"),
  retried: msg("Kirim ulang"),
  imported: msg("Impor"),
  lateFillGranted: msg("Beri kelonggaran"),
  bimbinganUnblocked: msg("Buka blokir bimbingan"),
  editReopened: msg("Buka edit riwayat"),
  mfaReset: msg("Reset MFA"),
};

export const ENTITY_LABELS: Record<string, string> = {
  post: msg("post"),
  project: msg("proyek"),
  education: msg("pendidikan"),
  skill: msg("skill"),
  experience: msg("pengalaman"),
  certification: msg("sertifikasi"),
  comment: msg("komentar"),
  category: msg("kategori"),
  tag: msg("tag"),
  media: msg("media"),
  translation: msg("terjemahan"),
  message: msg("pesan"),
  siteUser: msg("pengguna situs"),
  subscriber: msg("subscriber blog"),
  course: msg("mata kuliah"),
  courseMaterial: msg("materi kuliah"),
  schedule: msg("jadwal"),
  thesisStudent: msg("data bimbingan"),
  plagiarismCheck: msg("cek plagiarisme"),
  feedbackReport: msg("laporan mahasiswa"),
  announcement: msg("pengumuman"),
  perwalian: msg("perwalian"),
  settings: msg("pengaturan"),
  seo: msg("SEO"),
  role: msg("role"),
  uploadRule: msg("aturan upload"),
};

export const LOGIN_METHODS: Record<string, string> = {
  Password: msg("Password"),
  Google: msg("Google"),
  "Email OTP": msg("Email OTP"),
  Passkey: msg("Passkey"),
};

export const RANGES = [
  { key: "7d", days: 7, label: msg("7 hari terakhir") },
  { key: "30d", days: 30, label: msg("30 hari terakhir") },
  { key: "90d", days: 90, label: msg("90 hari terakhir") },
] as const;
