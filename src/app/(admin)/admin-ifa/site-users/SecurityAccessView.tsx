"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { SecurityOverview, SiteUser } from "@/lib/adminApi";
import {
  ArrowUp,
  Ban,
  Fingerprint,
  GraduationCap,
  KeyRound,
  Monitor,
  MoreHorizontal,
  Search,
  Shield,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { type Translate, activityDetail, activityTitle } from "../activity-logs/describe";
import type { ActivityItem } from "../activity-logs/labels";
import { AdminPageTour } from "../_shared/AdminPageTour";

const PAGE_SIZE = 8;

type MfaState = {
  method: "none" | "email_otp" | "passkey" | "totp";
  passkeys: { id: string; deviceName: string | null }[];
};

const MFA_METHOD_LABELS: Record<MfaState["method"], string> = {
  none: msg("Nonaktif"),
  email_otp: msg("Email OTP"),
  passkey: msg("Passkey"),
  totp: msg("Aplikasi Authenticator"),
};

const TABS = [
  { key: "users", label: msg("Pengguna Situs"), icon: Users },
  { key: "roles", label: msg("Peran & Hak Akses"), icon: KeyRound },
  { key: "policy", label: msg("Kebijakan Keamanan"), icon: ShieldCheck },
  { key: "sessions", label: msg("Sesi Aktif"), icon: Monitor },
  { key: "attempts", label: msg("Login Attempt"), icon: Fingerprint },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const ROLE_LABELS: Record<SiteUser["role"], string> = {
  admin: msg("Admin"),
  dosen: msg("Dosen IF"),
  mahasiswa: msg("Mahasiswa"),
  lainnya: msg("Lainnya"),
};

const ROLE_BADGE: Record<SiteUser["role"], string> = {
  admin: "bg-brand-50 text-brand-600 dark:bg-brand-500/15",
  dosen: "bg-success-50 text-success-600 dark:bg-success-500/15",
  mahasiswa: "bg-purple-50 text-purple-600 dark:bg-purple-500/15",
  lainnya: "bg-gray-100 text-gray-600 dark:bg-white/10",
};

const formatTime = (locale: Locale, value: string | null) =>
  value
    ? new Intl.DateTimeFormat(intlTag(locale), {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Asia/Jakarta",
      }).format(new Date(value))
    : "—";

function Avatar({
  user,
}: { user: { name?: string | null; email: string; picture?: string | null } }) {
  if (user.picture) {
     
    return (
      <img
        src={user.picture}
        alt=""
        className="h-8 w-8 rounded-full object-cover"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold uppercase text-brand-600 dark:bg-brand-500/20">
      {(user.name || user.email).slice(0, 2)}
    </span>
  );
}

function Pager({
  page,
  total,
  summary,
  onChange,
}: {
  page: number;
  total: number;
  summary: string;
  onChange: (page: number) => void;
}) {
  const t = useT();
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const numbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-gray-500 dark:text-gray-400">{summary}</p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label={t("Halaman sebelumnya")}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
        >
          ‹
        </button>
        {numbers.map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => onChange(number)}
            aria-current={number === page ? "page" : undefined}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm ${number === page ? "bg-brand-500 font-semibold text-white" : "border border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"}`}
          >
            {number}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          aria-label={t("Halaman berikutnya")}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
        >
          ›
        </button>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  added,
}: {
  icon: React.ElementType;
  tone: string;
  label: string;
  value: number;
  added: number;
}) {
  const t = useT();
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-3xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
          <ArrowUp className="h-3 w-3 text-success-600" />
          <span className="font-semibold text-success-600">{added}</span>
          {t("baru dalam 30 hari")}
        </p>
      </div>
    </div>
  );
}

const selectClass =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export function SecurityAccessView({
  users,
  overview,
}: {
  users: SiteUser[];
  overview: SecurityOverview | null;
}) {
  const t = useT() as Translate;
  const locale = useLocale();
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("users");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sessionPage, setSessionPage] = useState(1);
  const [attemptPage, setAttemptPage] = useState(1);
  const [detail, setDetail] = useState<SiteUser | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mfaState, setMfaState] = useState<MfaState | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaResetDone, setMfaResetDone] = useState(false);

  useEffect(() => {
    if (!detail) {
      setMfaState(null);
      setMfaResetDone(false);
      return;
    }
    let cancelled = false;
    setMfaLoading(true);
    fetch(`/api/admin/user-account/mfa-state?email=${encodeURIComponent(detail.email)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MfaState | null) => {
        if (!cancelled) setMfaState(data);
      })
      .catch(() => {
        if (!cancelled) setMfaState(null);
      })
      .finally(() => {
        if (!cancelled) setMfaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detail]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter(
      (user) =>
        (!role || user.role === role) &&
        (!status || (status === "active" ? user.active : !user.active)) &&
        (!term ||
          [user.name, user.email, user.lastIp, user.lastCity, user.lastCountry]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(term)),
    );
  }, [users, search, role, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    return start + index;
  });

  const sessions = overview?.sessions ?? [];
  const sessionsTotalPages = Math.max(1, Math.ceil(sessions.length / PAGE_SIZE));
  const currentSessionPage = Math.min(sessionPage, sessionsTotalPages);
  const shownSessions = sessions.slice(
    (currentSessionPage - 1) * PAGE_SIZE,
    currentSessionPage * PAGE_SIZE,
  );
  const attempts = overview?.loginAttempts ?? [];
  const attemptsTotalPages = Math.max(1, Math.ceil(attempts.length / PAGE_SIZE));
  const currentAttemptPage = Math.min(attemptPage, attemptsTotalPages);
  const shownAttempts = attempts.slice(
    (currentAttemptPage - 1) * PAGE_SIZE,
    currentAttemptPage * PAGE_SIZE,
  );

  const revoke = async (id: string) => {
    if (!window.confirm(t("Akhiri sesi login ini? Pengguna harus login ulang."))) return;
    setBusy(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/site-users/sessions/${encodeURIComponent(id)}/revoke`, {
        method: "POST",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t("Sesi tidak bisa diakhiri. Coba lagi."));
    } finally {
      setBusy(null);
    }
  };

  // Locks a visitor out of every device they were signed in on and clears
  // their registered passkey(s) — the recovery for someone whose passkey no
  // longer works on the device they're using (lost phone, re-registered
  // fingerprint, browser data cleared). They can sign in again right away
  // with just their Google account and set MFA up again from scratch.
  const resetMfa = async () => {
    if (!detail || !mfaState) return;
    const passkeyNote =
      mfaState.passkeys.length > 0
        ? t("{count} passkey akan dihapus. ", { count: mfaState.passkeys.length })
        : "";
    if (
      !window.confirm(
        t(
          'Reset MFA untuk "{email}"? {passkeyNote}Semua sesi login perangkat ini akan diakhiri, dan mereka harus login ulang lalu mengatur MFA dari awal jika perlu.',
          { email: detail.email, passkeyNote },
        ),
      )
    ) {
      return;
    }
    setBusy("mfa-reset");
    setError("");
    try {
      const res = await fetch("/api/admin/user-account/mfa-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: detail.email }),
      });
      if (!res.ok) throw new Error();
      setMfaState({ method: "none", passkeys: [] });
      setMfaResetDone(true);
      router.refresh();
    } catch {
      setError(t("MFA gagal direset. Coba lagi."));
    } finally {
      setBusy(null);
    }
  };

  const stats = overview?.stats;
  const policy = overview?.policy;
  const adminHours = policy ? Math.round(policy.adminSessionMs / 3_600_000) : 2;

  const location = (user: SiteUser) =>
    [user.lastCity, user.lastCountry].filter(Boolean).join(", ") || "—";

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=security-stat-cards]",
      popover: {
        title: t("Ringkasan pengguna"),
        description: t(
          "Jumlah total pengguna situs, dan rinciannya per peran (Admin, Dosen IF, Mahasiswa).",
        ),
      },
    },
    {
      element: "[data-tour=security-tabs]",
      popover: {
        title: t("5 area keamanan"),
        description: t(
          "Pengguna Situs, Peran & Hak Akses, Kebijakan Keamanan, Sesi Aktif, dan Login Attempt — semuanya dikelola lewat tab-tab ini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTour pageKey="admin-security-access" steps={tourSteps} />
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Security & Access")}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Kelola akses pengguna, peran, dan pengaturan keamanan untuk menjaga sistem tetap aman.",
          )}
        </p>
      </div>

      {error && <p className="text-sm text-error-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="security-stat-cards">
        <StatCard
          icon={Users}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Total Pengguna")}
          value={stats?.total.value ?? users.length}
          added={stats?.total.newThisMonth ?? 0}
        />
        <StatCard
          icon={Shield}
          tone="bg-brand-50 text-brand-600 dark:bg-brand-500/15"
          label={t("Admin")}
          value={stats?.admin.value ?? 0}
          added={stats?.admin.newThisMonth ?? 0}
        />
        <StatCard
          icon={User}
          tone="bg-success-50 text-success-600 dark:bg-success-500/15"
          label={t("Dosen IF")}
          value={stats?.dosen.value ?? 0}
          added={stats?.dosen.newThisMonth ?? 0}
        />
        <StatCard
          icon={GraduationCap}
          tone="bg-purple-50 text-purple-600 dark:bg-purple-500/15"
          label={t("Mahasiswa")}
          value={stats?.mahasiswa.value ?? 0}
          added={stats?.mahasiswa.newThisMonth ?? 0}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div
            className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3"
            role="tablist"
            data-tour="security-tabs"
          >
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  tab === key
                    ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(label)}
              </button>
            ))}
          </div>

          {tab === "users" && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Daftar Pengguna")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t(
                  "Pengunjung yang login dengan Google, beserta peran, status, dan login terakhirnya.",
                )}
              </p>

              <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t("Cari nama, email, atau IP…")}
                    aria-label={t("Cari nama, email, atau IP…")}
                    className={`${selectClass} w-full pl-9`}
                  />
                </div>
                <select
                  aria-label={t("Semua Peran")}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="">{t("Semua Peran")}</option>
                  {(Object.keys(ROLE_LABELS) as SiteUser["role"][]).map((key) => (
                    <option key={key} value={key}>
                      {t(ROLE_LABELS[key])}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t("Semua Status")}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="">{t("Semua Status")}</option>
                  <option value="active">{t("Sedang aktif")}</option>
                  <option value="inactive">{t("Tidak aktif")}</option>
                </select>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800">
                    <tr>
                      {[
                        msg("Nama"),
                        msg("Email"),
                        msg("Peran"),
                        msg("Status"),
                        msg("Terakhir Login"),
                        msg("Aksi"),
                      ].map((head) => (
                        <th key={head} className="px-3 py-3 font-medium">
                          {t(head)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-3 py-12 text-center text-gray-500">
                          {t("Tidak ada pengguna yang cocok.")}
                        </td>
                      </tr>
                    )}
                    {shown.map((user) => (
                      <tr
                        key={user.id}
                        onClick={() => setDetail(user)}
                        className="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5"
                      >
                        <td className="max-w-48 px-3 py-3">
                          <span className="flex min-w-0 items-center gap-2 font-medium text-gray-800 dark:text-white/90">
                            <Avatar user={user} />
                            <span className="truncate">{user.name || user.email}</span>
                          </span>
                        </td>
                        <td className="max-w-56 truncate px-3 py-3 text-gray-600 dark:text-gray-300">
                          {user.email}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${ROLE_BADGE[user.role]}`}
                          >
                            {t(ROLE_LABELS[user.role])}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${user.active ? "bg-success-500" : "bg-error-500"}`}
                            />
                            <span className={user.active ? "text-success-600" : "text-error-600"}>
                              {user.active ? t("Sedang aktif") : t("Tidak aktif")}
                            </span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {formatTime(locale, user.lastLoginAt)}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            aria-label={t("Lihat detail pengguna")}
                            onClick={(event) => {
                              event.stopPropagation();
                              setDetail(user);
                            }}
                            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t("Menampilkan {from} – {to} dari {total} pengguna", {
                    from: filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1,
                    to: Math.min(page * PAGE_SIZE, filtered.length),
                    total: filtered.length,
                  })}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    aria-label={t("Halaman sebelumnya")}
                    className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                  >
                    ‹
                  </button>
                  {pageNumbers.map((number) => (
                    <button
                      key={number}
                      type="button"
                      onClick={() => setPage(number)}
                      aria-current={number === page ? "page" : undefined}
                      className={`h-9 min-w-9 rounded-lg px-3 text-sm ${number === page ? "bg-brand-500 font-semibold text-white" : "border border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"}`}
                    >
                      {number}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label={t("Halaman berikutnya")}
                    className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "roles" && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Peran & Hak Akses")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t(
                  "Peran ditentukan otomatis dari akun Google yang dipakai login. Tidak ada peran yang perlu diatur manual.",
                )}
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800">
                    <tr>
                      {[msg("Peran"), msg("Akun"), msg("Yang bisa dilakukan")].map((head) => (
                        <th key={head} className="px-3 py-3 font-medium">
                          {t(head)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        [
                          "admin",
                          msg("Email pemilik situs"),
                          msg(
                            "Semua fitur panel admin, semua materi tanpa menunggu jadwal rilis, dan login admin.",
                          ),
                        ],
                        [
                          "dosen",
                          "@if.itera.ac.id",
                          msg("Mengunduh materi kuliah, berkomentar, dan menyukai artikel."),
                        ],
                        [
                          "mahasiswa",
                          "@student.itera.ac.id",
                          msg(
                            "Mengunduh materi kuliah, berkomentar, dan menyukai artikel. Dashboard Bimbingan dan Chatbot Perwalian adalah dua akses terpisah — masing-masing baru terbuka setelah mahasiswa mengajukan dan disetujui dosen/admin secara tersendiri; menjadi mahasiswa bimbingan tidak otomatis menjadikannya mahasiswa wali, begitu juga sebaliknya.",
                          ),
                        ],
                        [
                          "lainnya",
                          msg("Akun Google lain"),
                          msg(
                            "Berkomentar dan menyukai artikel. Materi kuliah tidak bisa diunduh.",
                          ),
                        ],
                      ] as [SiteUser["role"], string, string][]
                    ).map(([key, account, can]) => (
                      <tr
                        key={key}
                        className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                      >
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${ROLE_BADGE[key]}`}
                          >
                            {t(ROLE_LABELS[key])}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{t(account)}</td>
                        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{t(can)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "policy" && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Kebijakan Keamanan")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t("Aturan keamanan yang sedang berlaku di sistem ini.")}
              </p>
              <ul className="mt-4 flex flex-col divide-y divide-gray-100 text-sm dark:divide-gray-800">
                {[
                  [
                    msg("Login admin"),
                    t(
                      "Password atau Google, dengan verifikasi dua langkah (email OTP atau passkey) yang bisa diaktifkan.",
                    ),
                  ],
                  [
                    msg("Masa berlaku sesi admin"),
                    t("{hours} jam, maksimal {count} sesi aktif sekaligus.", {
                      hours: adminHours,
                      count: policy?.maxAdminSessions ?? 10,
                    }),
                  ],
                  [
                    msg("Sesi pengunjung"),
                    t("Berakhir otomatis setelah 2 jam tanpa aktivitas, dan paling lama 7 hari."),
                  ],
                  [
                    msg("Verifikasi dua langkah pengunjung"),
                    t("Opsional; pengunjung mengaturnya sendiri di halaman Pengaturan mereka."),
                  ],
                  [
                    msg("Perubahan MFA"),
                    t("Mengubah atau menghapus metode verifikasi meminta verifikasi ulang."),
                  ],
                  [
                    msg("Riwayat aktivitas admin"),
                    t("Disimpan {days} hari, lalu dihapus otomatis.", {
                      days: policy?.activityRetentionDays ?? 180,
                    }),
                  ],
                ].map(([label, value]) => (
                  <li key={label} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6">
                    <span className="w-56 shrink-0 font-medium text-gray-800 dark:text-white/90">
                      {t(label)}
                    </span>
                    <span className="text-gray-600 dark:text-gray-300">{value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "sessions" && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Sesi Aktif")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t(
                  "Perangkat pengunjung yang sedang login. Mengakhiri sesi memaksa mereka login ulang.",
                )}{" "}
                <Link
                  href="/admin-ifa/settings"
                  className="font-medium text-brand-500 hover:text-brand-600"
                >
                  {t("Sesi admin ada di Settings.")}
                </Link>
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800">
                    <tr>
                      {[
                        msg("Pengguna"),
                        msg("Perangkat"),
                        msg("IP Address"),
                        msg("Login"),
                        msg("Aktif terakhir"),
                        msg("Aksi"),
                      ].map((head) => (
                        <th key={head} className="px-3 py-3 font-medium">
                          {t(head)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-3 py-12 text-center text-gray-500">
                          {t("Tidak ada sesi aktif.")}
                        </td>
                      </tr>
                    )}
                    {shownSessions.map((session) => (
                      <tr
                        key={session.id}
                        className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                      >
                        <td className="px-3 py-3">
                          <span className="block font-medium text-gray-800 dark:text-white/90">
                            {session.email}
                          </span>
                          <span
                            className={`mt-0.5 inline-block rounded-md px-2 py-0.5 text-xs ${ROLE_BADGE[session.role]}`}
                          >
                            {t(ROLE_LABELS[session.role])}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {session.browser ? `${session.browser} / ${session.os ?? "?"}` : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {session.ipAddress ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {formatTime(locale, session.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {formatTime(locale, session.lastSeenAt)}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            disabled={busy === session.id}
                            onClick={() => revoke(session.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-error-200 px-3 py-1.5 text-xs font-medium text-error-600 hover:bg-error-50 disabled:opacity-50 dark:border-error-500/30"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            {t("Akhiri")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pager
                page={currentSessionPage}
                total={sessions.length}
                onChange={setSessionPage}
                summary={t("Menampilkan {from} – {to} dari {total} sesi", {
                  from: (currentSessionPage - 1) * PAGE_SIZE + 1,
                  to: Math.min(currentSessionPage * PAGE_SIZE, sessions.length),
                  total: sessions.length,
                })}
              />
            </div>
          )}

          {tab === "attempts" && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Login Attempt")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t(
                  "Percobaan login dan kejadian keamanan pada akun admin. Percobaan dengan username yang tidak dikenal tidak dicatat.",
                )}
              </p>
              <ul className="mt-4 flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
                {attempts.length === 0 && (
                  <li className="py-8 text-center text-sm text-gray-500">
                    {t("Belum ada catatan.")}
                  </li>
                )}
                {shownAttempts.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`h-2 w-2 rounded-full ${item.success ? "bg-success-500" : "bg-error-500"}`}
                      />
                      <span className="font-medium text-gray-800 dark:text-white/90">
                        {activityTitle(item, t)}
                      </span>
                      <span className="text-gray-500">{item.actor}</span>
                    </span>
                    <span className="text-xs text-gray-500">
                      {item.ipAddress ?? "—"} · {formatTime(locale, item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
              <Pager
                page={currentAttemptPage}
                total={attempts.length}
                onChange={setAttemptPage}
                summary={t("Menampilkan {from} – {to} dari {total} catatan", {
                  from: (currentAttemptPage - 1) * PAGE_SIZE + 1,
                  to: Math.min(currentAttemptPage * PAGE_SIZE, attempts.length),
                  total: attempts.length,
                })}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Pengaturan Cepat")}
            </h2>
            <ul className="mt-4 flex flex-col gap-4">
              {(
                [
                  [
                    KeyRound,
                    msg("Ubah Password Admin"),
                    msg("Perbarui password akun admin"),
                    "/admin-ifa/settings",
                    null,
                  ],
                  [
                    ShieldCheck,
                    msg("Autentikasi Dua Faktor"),
                    msg("Aktifkan 2FA untuk keamanan tambahan"),
                    "/admin-ifa/settings",
                    null,
                  ],
                  [
                    Monitor,
                    msg("Sesi Aktif"),
                    msg("Lihat perangkat yang sedang login"),
                    null,
                    "sessions",
                  ],
                  [Ban, msg("Batasi Akses IP (Opsional)"), msg("Segera dirilis"), null, null],
                ] as [React.ElementType, string, string, string | null, TabKey | null][]
              ).map(([Icon, title, hint, href, target]) => {
                const inner = (
                  <>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-gray-800 dark:text-white/90">
                        {t(title)}
                      </span>
                      <span className="block text-xs text-gray-500">{t(hint)}</span>
                    </span>
                  </>
                );
                return (
                  <li key={title}>
                    {href ? (
                      <Link href={href} className="flex items-center gap-3">
                        {inner}
                      </Link>
                    ) : target ? (
                      <button
                        type="button"
                        onClick={() => setTab(target)}
                        className="flex items-center gap-3 text-left"
                      >
                        {inner}
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 opacity-60">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Aktivitas Keamanan Terbaru")}
              </h2>
              <Link
                href="/admin-ifa/activity-logs"
                className="text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {t("Lihat Semua")}
              </Link>
            </div>
            <ul className="mt-4 flex flex-col gap-4">
              {(overview?.recentActivity.length ?? 0) === 0 && (
                <li className="text-sm text-gray-500">{t("Belum ada catatan.")}</li>
              )}
              {overview?.recentActivity.map((item: ActivityItem) => (
                <li key={item.id} className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      item.success
                        ? "bg-success-50 text-success-600 dark:bg-success-500/15"
                        : "bg-error-50 text-error-600 dark:bg-error-500/15"
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-gray-800 dark:text-white/90">
                      {activityTitle(item, t)}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {item.actor} • {formatTime(locale, item.createdAt)}
                    </span>
                    <span className="block truncate text-xs text-gray-400">
                      {activityDetail(item, t)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {detail && (
        <div
          className="fixed inset-0 z-99999 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetail(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <Avatar user={detail} />
              <div className="min-w-0">
                <p className="truncate font-semibold text-gray-800 dark:text-white/90">
                  {detail.name || detail.email}
                </p>
                <p className="truncate text-sm text-gray-500">{detail.email}</p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
              {(
                [
                  [msg("Peran"), t(ROLE_LABELS[detail.role])],
                  [msg("Status"), detail.active ? t("Sedang aktif") : t("Tidak aktif")],
                  [msg("Login pertama"), formatTime(locale, detail.firstLoginAt)],
                  [msg("Terakhir Login"), formatTime(locale, detail.lastLoginAt)],
                  [msg("Logout terakhir"), formatTime(locale, detail.lastLogoutAt)],
                  [msg("Jumlah login"), String(detail.loginCount)],
                  [msg("IP Address"), detail.lastIp ?? "—"],
                  [msg("Lokasi"), location(detail)],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-gray-500">{t(label)}</dt>
                  <dd className="text-gray-800 dark:text-white/90">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                <ShieldCheck className="h-4 w-4 text-brand-500" />
                {t("Keamanan Akun")}
              </h3>
              {mfaLoading ? (
                <p className="mt-2 text-sm text-gray-400">{t("Memuat…")}</p>
              ) : mfaState ? (
                <>
                  <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
                    <dt className="text-gray-500">{t("Metode MFA")}</dt>
                    <dd className="text-gray-800 dark:text-white/90">
                      {t(MFA_METHOD_LABELS[mfaState.method])}
                    </dd>
                    <dt className="text-gray-500">{t("Passkey terdaftar")}</dt>
                    <dd className="text-gray-800 dark:text-white/90">{mfaState.passkeys.length}</dd>
                  </dl>
                  {mfaResetDone ? (
                    <p className="mt-3 text-sm text-success-600 dark:text-success-400">
                      {t("MFA sudah direset. Pengguna bisa login lagi tanpa MFA.")}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={resetMfa}
                      disabled={
                        busy === "mfa-reset" ||
                        (mfaState.method === "none" && mfaState.passkeys.length === 0)
                      }
                      className="mt-3 h-9 rounded-lg border border-error-300 px-3 text-sm font-medium text-error-600 hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-error-800 dark:text-error-400 dark:hover:bg-error-500/10"
                    >
                      {busy === "mfa-reset" ? t("Mereset…") : t("Reset MFA")}
                    </button>
                  )}
                  <p className="mt-2 text-xs text-gray-400">
                    {t(
                      "Gunakan ini kalau pengguna tidak bisa login karena passkey/OTP-nya bermasalah. Menghapus passkey terdaftar dan mematikan MFA sampai mereka mengaturnya lagi.",
                    )}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-gray-400">
                  {t("Data keamanan tidak bisa dimuat.")}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDetail(null)}
              className="mt-4 h-11 w-full rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            >
              {t("Tutup")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
