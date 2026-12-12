import { formatDateTimeWib } from '../common/i18n';
import type { EmailSpec } from '../thesis-students/student-email';
import { describeUserAgent } from '../user-account/user-agent';

export type AlertAudience = 'admin' | 'student';

/** What an alert is about: a login, a burst of failures, or one security-change event type. */
export type AlertKind = 'login' | 'failures' | (string & {});

export type AlertContext = {
  audience: AlertAudience;
  kind: AlertKind;
  time: Date;
  userAgent?: string | null;
  ipAddress?: string | null;
  location?: { city?: string | null; country?: string | null } | null;
  /** Failures in the window (kind 'failures'). */
  failures?: number;
  /** Recovery codes left (kind 'recovery_code_used'). */
  remaining?: number | null;
  /** Which switches were turned off (kind 'security_alerts_disabled'). */
  turnedOff?: string[];
};

export type SecurityAlertEmail = {
  id: EmailSpec;
  en: EmailSpec;
  callout: { id: string; en: string };
  footerReason: { id: string; en: string };
};

const HEADINGS: Record<string, { id: string; en: string }> = {
  login: {
    id: 'Login dari perangkat atau lokasi baru',
    en: 'Sign-in from a new device or location',
  },
  failures: {
    id: 'Percobaan masuk gagal berulang',
    en: 'Repeated failed sign-in attempts',
  },
  password_changed: { id: 'Password diganti', en: 'Password changed' },
  password_reset: { id: 'Password diatur ulang', en: 'Password reset' },
  mfa_method_changed: { id: 'Metode MFA diubah', en: 'MFA method changed' },
  passkey_added: { id: 'Passkey ditambahkan', en: 'Passkey added' },
  passkey_removed: { id: 'Passkey dihapus', en: 'Passkey removed' },
  totp_enabled: {
    id: 'Aplikasi autentikator diaktifkan',
    en: 'Authenticator app enabled',
  },
  totp_reset: {
    id: 'Aplikasi autentikator dihapus',
    en: 'Authenticator app removed',
  },
  sessions_revoked: {
    id: 'Perangkat lain dikeluarkan',
    en: 'Other devices signed out',
  },
  session_revoked: {
    id: 'Satu sesi login dikeluarkan',
    en: 'A session was signed out',
  },
  recovery_code_used: {
    id: 'Kode pemulihan dipakai',
    en: 'Recovery code used',
  },
  recovery_codes_generated: {
    id: 'Kode pemulihan dibuat ulang',
    en: 'Recovery codes regenerated',
  },
  passphrase_set: { id: 'Passphrase diatur', en: 'Passphrase set' },
  passphrase_changed: { id: 'Passphrase diganti', en: 'Passphrase changed' },
  passphrase_reset: {
    id: 'Passphrase diatur ulang',
    en: 'Passphrase reset',
  },
  deletion_requested: {
    id: 'Permintaan hapus akun diajukan',
    en: 'Account deletion requested',
  },
  security_alerts_disabled: {
    id: 'Notifikasi keamanan dimatikan',
    en: 'Security notifications turned off',
  },
  deletion_cancelled: {
    id: 'Permintaan hapus akun dibatalkan',
    en: 'Account deletion request cancelled',
  },
};

export const TOGGLE_LABELS: Record<string, { id: string; en: string }> = {
  enabled: {
    id: 'Semua notifikasi keamanan',
    en: 'All security notifications',
  },
  newLogin: { id: 'Login baru', en: 'New sign-ins' },
  failedAttempts: { id: 'Percobaan gagal', en: 'Failed attempts' },
  securityChanges: { id: 'Perubahan keamanan', en: 'Security changes' },
};

const CALLOUT = {
  admin: {
    id: 'Jika ini bukan Anda, buka Pengaturan › Sesi Aktif, pilih “Keluar dari perangkat lain”, lalu ganti password.',
    en: "If this wasn't you, open Settings › Active Sessions, choose “Sign out other devices”, then change your password.",
  },
  student: {
    id: 'Jika ini bukan kamu, buka Pengaturan › Sesi Login Aktif, keluarkan perangkat lain, lalu hubungi dosen pembimbing.',
    en: "If this wasn't you, open Settings › Active Sessions, sign out other devices, then contact your supervisor.",
  },
};

const FOOTER_REASON = {
  id: 'Email ini dikirim karena notifikasi keamanan akun Anda aktif. Atur di Pengaturan › Notifikasi Email.',
  en: 'Sent because security notifications are on for your account. Change this in Settings › Email notifications.',
};

const CTA_PATH = {
  admin: '/admin-ifa/settings',
  student: '/dashboard-mahasiswa/pengaturan',
};

export function hasSecurityAlertHeading(kind: string): boolean {
  return kind in HEADINGS;
}

/**
 * The paragraphs only ever hold fixed wording and plain numbers: the
 * User-Agent, IP and location are attacker-influenced, so they live in the
 * details rows (plain text, escaped by the renderer) and nowhere else.
 */
export function buildSecurityAlert(ctx: AlertContext): SecurityAlertEmail {
  const heading = HEADINGS[ctx.kind] ?? {
    id: 'Aktivitas keamanan akun',
    en: 'Account security activity',
  };

  const paragraphsId: string[] = [];
  const paragraphsEn: string[] = [];
  if (ctx.kind === 'login') {
    paragraphsId.push(
      'Akun Anda baru saja dipakai masuk dari perangkat atau lokasi yang belum pernah dipakai sebelumnya.',
    );
    paragraphsEn.push(
      'There was a sign-in to your account from a device or location not seen on it before.',
    );
  } else if (ctx.kind === 'failures') {
    const count = Math.max(0, Math.trunc(ctx.failures ?? 0));
    paragraphsId.push(
      `Ada **${count}** percobaan masuk atau verifikasi yang gagal pada akun Anda dalam 15 menit terakhir. Percobaan terakhir:`,
    );
    paragraphsEn.push(
      `There were **${count}** failed sign-in or verification attempts on your account in the last 15 minutes. The latest one:`,
    );
  } else {
    paragraphsId.push(
      `Ada perubahan keamanan pada akun Anda: **${heading.id}**.`,
    );
    paragraphsEn.push(
      `A security change was made on your account: **${heading.en}**.`,
    );
    if (
      ctx.kind === 'recovery_code_used' &&
      typeof ctx.remaining === 'number'
    ) {
      const left = Math.max(0, Math.trunc(ctx.remaining));
      paragraphsId.push(`Sisa kode pemulihan: **${left}**.`);
      paragraphsEn.push(`Recovery codes left: **${left}**.`);
    }
  }

  const device = ctx.userAgent ? describeUserAgent(ctx.userAgent) : null;
  const unknownOs = device?.os === 'Perangkat tidak dikenal';
  const place = [ctx.location?.city, ctx.location?.country]
    .filter(Boolean)
    .join(', ');

  const rows = (locale: 'id' | 'en'): [string, string][] => {
    const out: [string, string][] = [
      [
        locale === 'id' ? 'Waktu' : 'Time',
        `${formatDateTimeWib(ctx.time, locale)} WIB`,
      ],
    ];
    const off = (ctx.turnedOff ?? []).filter((key) => key in TOGGLE_LABELS);
    if (off.length > 0) {
      out.push([
        locale === 'id' ? 'Dimatikan' : 'Turned off',
        off.map((key) => TOGGLE_LABELS[key][locale]).join(', '),
      ]);
    }
    if (device) {
      const os = unknownOs && locale === 'en' ? 'Unknown device' : device.os;
      out.push([
        locale === 'id' ? 'Perangkat' : 'Device',
        `${device.browser} · ${os}`,
      ]);
    }
    if (place) out.push([locale === 'id' ? 'Lokasi' : 'Location', place]);
    if (ctx.ipAddress) {
      out.push([locale === 'id' ? 'Alamat IP' : 'IP address', ctx.ipAddress]);
    }
    return out;
  };

  const base = process.env.FRONTEND_URL?.trim().replace(/\/+$/, '');
  const url = base ? `${base}${CTA_PATH[ctx.audience]}` : null;
  const subject = `Peringatan keamanan: ${heading.id}`;

  return {
    id: {
      subject,
      heading: heading.id,
      greeting: 'Halo,',
      paragraphs: paragraphsId,
      details: rows('id'),
      cta: url ? { label: 'Periksa aktivitas', url } : undefined,
    },
    en: {
      subject,
      heading: heading.en,
      greeting: 'Hello,',
      paragraphs: paragraphsEn,
      details: rows('en'),
      cta: url ? { label: 'Review activity', url } : undefined,
    },
    callout: CALLOUT[ctx.audience],
    footerReason: FOOTER_REASON,
  };
}
