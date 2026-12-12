import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { AdminActivityService } from '../admin-security/admin-activity.service';
import { UserActivityService } from '../user-account/user-activity.service';
import type { UserAccountMailer } from '../user-account/user-account-mailer';
import type { ActivityLogService } from '../activity-log/activity-log.service';
import { renderBilingualEmail } from '../thesis-students/student-email';
import { AdminSecurityController } from '../admin-security/admin-security.controller';
import { UserSettingsService } from '../user-account/user-settings.service';
import { buildSecurityAlert } from './security-alert-copy';
import { SecurityAlertService } from './security-alert.service';
import { settleWithin } from './settle-within';

// Real SQLite + the real migrations (the throttle claim and the history scan
// live in queries); the mailer is mocked so nothing ever reaches SMTP.
const STUDENT = 'alice@student.itera.ac.id';
const CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const FIREFOX_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:120.0) Gecko/20100101 Firefox/120.0';
const MINUTE = 60_000;

describe('SecurityAlertService', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let service: SecurityAlertService;
  let adminId: string;
  const mailer = { sendSecurityAlert: jest.fn() };

  beforeAll(() => {
    process.env.ADMIN_EMAIL = 'owner@example.com';
    process.env.FRONTEND_URL = 'http://localhost:3001';
    workDir = mkdtempSync(join(tmpdir(), 'security-alert-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    mailer.sendSecurityAlert.mockReset();
    mailer.sendSecurityAlert.mockResolvedValue(undefined);
    process.env.ADMIN_EMAIL = 'owner@example.com';
    process.env.FRONTEND_URL = 'http://localhost:3001';
    await prisma.adminSecurityEvent.deleteMany();
    await prisma.adminUser.deleteMany();
    await prisma.userSecurityEvent.deleteMany();
    await prisma.userSecuritySetting.deleteMany();
    adminId = (
      await prisma.adminUser.create({
        data: { username: 'admin', passwordHash: 'x' },
      })
    ).id;
    service = new SecurityAlertService(
      prisma as unknown as PrismaService,
      mailer as unknown as UserAccountMailer,
    );
  });

  const admin = () => ({ kind: 'admin' as const, adminId });
  const student = () => ({ kind: 'user' as const, email: STUDENT });

  async function adminEvent(
    type: string,
    over: {
      detail?: string;
      userAgent?: string;
      ipAddress?: string;
      city?: string;
      country?: string;
      countryCode?: string;
      createdAt?: Date;
    } = {},
  ) {
    return prisma.adminSecurityEvent.create({
      data: {
        adminId,
        type,
        userAgent: CHROME_WIN,
        ipAddress: '203.0.113.5',
        ...over,
      },
    });
  }

  async function userEvent(
    type: string,
    over: Parameters<typeof adminEvent>[1] = {},
  ) {
    return prisma.userSecurityEvent.create({
      data: {
        email: STUDENT,
        type,
        userAgent: CHROME_WIN,
        ipAddress: '203.0.113.5',
        ...over,
      },
    });
  }

  const lastMail = () => {
    const call = mailer.sendSecurityAlert.mock.calls.at(-1) as [
      string,
      Parameters<UserAccountMailer['sendSecurityAlert']>[1],
    ];
    return { to: call[0], email: call[1] };
  };

  it('password_changed -> one alert to ADMIN_EMAIL', async () => {
    const event = await adminEvent('password_changed');
    await service.onEvent(admin(), event);
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    const { to, email } = lastMail();
    expect(to).toBe('owner@example.com');
    expect(email.id.heading).toBe('Password diganti');
    expect(email.en.heading).toBe('Password changed');
    expect(email.id.cta?.url).toBe('http://localhost:3001/admin-ifa/settings');
  });

  it('does nothing for an admin when ADMIN_EMAIL is unset', async () => {
    delete process.env.ADMIN_EMAIL;
    await service.onEvent(admin(), await adminEvent('password_changed'));
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
  });

  it('omits the CTA when FRONTEND_URL is unset', async () => {
    delete process.env.FRONTEND_URL;
    await service.onEvent(admin(), await adminEvent('passkey_added'));
    expect(lastMail().email.id.cta).toBeUndefined();
  });

  it('does not alert on login_success via onEvent', async () => {
    await service.onEvent(admin(), await adminEvent('login_success'));
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
  });

  it('student never gets password_* alerts; admin never gets passphrase_* ones', async () => {
    await service.onEvent(student(), await userEvent('password_changed'));
    await service.onEvent(admin(), await adminEvent('passphrase_set'));
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
  });

  it('alerts on every security-change type for its side', async () => {
    const adminTypes = [
      'password_changed',
      'password_reset',
      'mfa_method_changed',
      'passkey_added',
      'passkey_removed',
      'totp_enabled',
      'totp_reset',
      'sessions_revoked',
      'session_revoked',
      'recovery_code_used',
      'recovery_codes_generated',
    ];
    for (const type of adminTypes) {
      await service.onEvent(admin(), await adminEvent(type));
    }
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(adminTypes.length);
    mailer.sendSecurityAlert.mockClear();
    const studentTypes = [
      'mfa_method_changed',
      'passkey_added',
      'passkey_removed',
      'totp_enabled',
      'totp_reset',
      'sessions_revoked',
      'session_revoked',
      'recovery_code_used',
      'recovery_codes_generated',
      'passphrase_set',
      'passphrase_changed',
      'passphrase_reset',
      'deletion_requested',
      'deletion_cancelled',
    ];
    for (const type of studentTypes) {
      await service.onEvent(student(), await userEvent(type));
    }
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(studentTypes.length);
  });

  it('securityChanges off -> none; master off -> none even for new login', async () => {
    await prisma.adminUser.update({
      where: { id: adminId },
      data: { notifySecurityChanges: false },
    });
    await service.onEvent(admin(), await adminEvent('password_changed'));
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();

    await prisma.adminUser.update({
      where: { id: adminId },
      data: { notifySecurityChanges: true, notifySecurityEmail: false },
    });
    await service.onEvent(admin(), await adminEvent('password_changed'));
    await adminEvent('login_success', {
      createdAt: new Date(Date.now() - 5 * MINUTE),
    });
    const second = await adminEvent('login_success', {
      userAgent: FIREFOX_MAC,
    });
    await service.onLoginLocated(admin(), second.id);
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
  });

  describe('failed attempts', () => {
    async function fail(type = 'mfa_failed') {
      const event = await adminEvent(type);
      await service.onEvent(admin(), event);
    }

    it('3 mfa_failed in 15 min -> one alert; 6 more -> still one; after 61 min another', async () => {
      await fail();
      await fail();
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
      await fail();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      for (let index = 0; index < 6; index++) await fail();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);

      await prisma.adminUser.update({
        where: { id: adminId },
        data: { lastFailedAlertAt: new Date(Date.now() - 61 * MINUTE) },
      });
      await fail();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(2);
    });

    it('concurrent failures after 2 prior ones send exactly one alert', async () => {
      await fail();
      await fail();
      const events = await Promise.all(
        Array.from({ length: 5 }, () => adminEvent('mfa_failed')),
      );
      await Promise.all(events.map((event) => service.onEvent(admin(), event)));
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    });

    it('2 failures -> none', async () => {
      await fail('login_failed');
      await fail('step_up_failed');
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
    });

    it('counts the three failure types together and reports the count', async () => {
      await fail('login_failed');
      await fail('mfa_failed');
      await fail('step_up_failed');
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      const { email } = lastMail();
      expect(email.id.heading).toBe('Percobaan masuk gagal berulang');
      expect(email.en.heading).toBe('Repeated failed sign-in attempts');
      expect(email.id.paragraphs.join(' ')).toContain('**3**');
      expect(email.id.details?.map(([label]) => label)).toEqual(
        expect.arrayContaining(['Perangkat', 'Alamat IP']),
      );
    });

    it('ignores failures older than 15 minutes', async () => {
      const old = new Date(Date.now() - 20 * MINUTE);
      await adminEvent('mfa_failed', { createdAt: old });
      await adminEvent('mfa_failed', { createdAt: old });
      await fail();
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
    });

    it('failedAttempts off -> none and the throttle is not consumed', async () => {
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { notifyFailedAttempts: false },
      });
      await fail();
      await fail();
      await fail();
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
      const row = await prisma.adminUser.findUnique({ where: { id: adminId } });
      expect(row?.lastFailedAlertAt).toBeNull();
    });

    it('student without a UserSecuritySetting row gets failure alerts (defaults on)', async () => {
      for (let index = 0; index < 3; index++) {
        await service.onEvent(student(), await userEvent('mfa_failed'));
      }
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      expect(lastMail().to).toBe(STUDENT);
      const row = await prisma.userSecuritySetting.findUnique({
        where: { email: STUDENT },
      });
      expect(row?.lastFailedAlertAt).not.toBeNull();
    });
  });

  describe('new login', () => {
    const place = {
      city: 'Bandar Lampung',
      country: 'Indonesia',
      countryCode: 'ID',
    };

    it('first ever login -> none; second login same UA/location -> none; new UA -> one', async () => {
      const first = await adminEvent('login_success', {
        ...place,
        createdAt: new Date(Date.now() - 30 * MINUTE),
      });
      await service.onLoginLocated(admin(), first.id);
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();

      const same = await adminEvent('login_success', {
        ...place,
        createdAt: new Date(Date.now() - 20 * MINUTE),
      });
      await service.onLoginLocated(admin(), same.id);
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();

      const fresh = await adminEvent('login_success', {
        ...place,
        userAgent: FIREFOX_MAC,
      });
      await service.onLoginLocated(admin(), fresh.id);
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      const { to, email } = lastMail();
      expect(to).toBe('owner@example.com');
      expect(email.id.heading).toBe('Login dari perangkat atau lokasi baru');
      expect(email.en.heading).toBe('Sign-in from a new device or location');
      expect(email.id.details).toEqual(
        expect.arrayContaining([
          ['Perangkat', 'Firefox · macOS'],
          ['Lokasi', 'Bandar Lampung, Indonesia'],
          ['Alamat IP', '203.0.113.5'],
        ]),
      );
    });

    it('a new location alone raises an alert, and newLogin off silences it', async () => {
      await adminEvent('login_success', {
        ...place,
        createdAt: new Date(Date.now() - 20 * MINUTE),
      });
      const moved = await adminEvent('login_success', {
        city: 'Jakarta',
        country: 'Indonesia',
        countryCode: 'ID',
      });
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { notifyNewLogin: false },
      });
      await service.onLoginLocated(admin(), moved.id);
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { notifyNewLogin: true },
      });
      await service.onLoginLocated(admin(), moved.id);
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    });

    it('student variant goes to the student email and links /dashboard-mahasiswa/pengaturan', async () => {
      await userEvent('login_success', {
        createdAt: new Date(Date.now() - 20 * MINUTE),
      });
      const fresh = await userEvent('login_success', {
        userAgent: FIREFOX_MAC,
      });
      await service.onLoginLocated(student(), fresh.id);
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      const { to, email } = lastMail();
      expect(to).toBe(STUDENT);
      expect(email.id.cta?.url).toBe(
        'http://localhost:3001/dashboard-mahasiswa/pengaturan',
      );
      expect(email.callout?.id).toContain('hubungi dosen pembimbing');
    });

    it('a failed attempt from a new UA does not make that UA known: the next successful login from it still alerts', async () => {
      await adminEvent('login_success', {
        ...place,
        createdAt: new Date(Date.now() - 30 * MINUTE),
      });
      await adminEvent('login_failed', {
        ...place,
        userAgent: FIREFOX_MAC,
        createdAt: new Date(Date.now() - 20 * MINUTE),
      });
      const attacker = await adminEvent('login_success', {
        ...place,
        userAgent: FIREFOX_MAC,
      });
      await service.onLoginLocated(admin(), attacker.id);
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      expect(lastMail().email.id.heading).toBe(
        'Login dari perangkat atau lokasi baru',
      );
    });

    it('unknown event id is ignored', async () => {
      await service.onLoginLocated(admin(), 'nope');
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
    });
  });

  it('recovery_code_used alert mentions the remaining count', async () => {
    const event = await adminEvent('recovery_code_used', {
      detail: 'remaining: 7',
    });
    await service.onEvent(admin(), event);
    const { email } = lastMail();
    expect(email.id.heading).toBe('Kode pemulihan dipakai');
    expect(email.en.heading).toBe('Recovery code used');
    expect(email.id.paragraphs.join(' ')).toContain('**7**');
    expect(email.en.paragraphs.join(' ')).toContain('**7**');
  });

  it('recovery_codes_generated heading', async () => {
    await service.onEvent(
      admin(),
      await adminEvent('recovery_codes_generated'),
    );
    expect(lastMail().email.id.heading).toBe('Kode pemulihan dibuat ulang');
    expect(lastMail().email.en.heading).toBe('Recovery codes regenerated');
  });

  it('recovery_codes_generated with detail "initial" (part of switching MFA on) sends nothing, on both sides; a regeneration still does', async () => {
    await service.onEvent(
      admin(),
      await adminEvent('recovery_codes_generated', { detail: 'initial' }),
    );
    await service.onEvent(
      student(),
      await userEvent('recovery_codes_generated', { detail: 'initial' }),
    );
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();

    await service.onEvent(
      admin(),
      await adminEvent('recovery_codes_generated'),
    );
    await service.onEvent(
      student(),
      await userEvent('recovery_codes_generated'),
    );
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(2);
  });

  describe('the site owner signing in through the public (student) side', () => {
    const OWNER = 'Owner@Example.com ';
    const owner = () => ({ kind: 'user' as const, email: OWNER });
    const ownerEvent = (type: string) =>
      prisma.userSecurityEvent.create({
        data: {
          email: OWNER,
          type,
          userAgent: CHROME_WIN,
          ipAddress: '203.0.113.5',
        },
      });

    it('sends no alert of any kind for a user owner whose email is ADMIN_EMAIL (case-insensitive); the admin side covers it', async () => {
      // Two earlier logins so the third, from a new browser, would alert.
      await ownerEvent('login_success');
      await ownerEvent('login_success');
      const login = await prisma.userSecurityEvent.create({
        data: {
          email: OWNER,
          type: 'login_success',
          userAgent: FIREFOX_MAC,
          ipAddress: '198.51.100.7',
        },
      });
      await service.onLoginLocated(owner(), login.id);
      for (const type of [
        'passphrase_changed',
        'mfa_method_changed',
        'security_alerts_disabled',
        'login_failed',
        'login_failed',
        'login_failed',
        'mfa_failed',
      ]) {
        await service.onEvent(owner(), await ownerEvent(type));
      }
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
    });

    it('with ADMIN_EMAIL unset nobody is treated as the owner: a student passphrase_changed sends exactly one mail', async () => {
      delete process.env.ADMIN_EMAIL;
      try {
        await service.onEvent(student(), await userEvent('passphrase_changed'));
        expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      } finally {
        process.env.ADMIN_EMAIL = 'owner@example.com';
      }
    });

    it('a different student on the same side is still alerted', async () => {
      await service.onEvent(student(), await userEvent('passphrase_changed'));
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    });
  });

  it('missing UserSecuritySetting row = defaults on', async () => {
    expect(
      await prisma.userSecuritySetting.findUnique({
        where: { email: STUDENT },
      }),
    ).toBeNull();
    await service.onEvent(student(), await userEvent('passphrase_reset'));
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    expect(lastMail().email.id.heading).toBe('Passphrase diatur ulang');
  });

  it('student with notifySecurityEmail off gets nothing', async () => {
    await prisma.userSecuritySetting.create({
      data: { email: STUDENT, notifySecurityEmail: false },
    });
    await service.onEvent(student(), await userEvent('passkey_added'));
    expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
  });

  it('mailer throwing does not throw from onEvent or onLoginLocated', async () => {
    mailer.sendSecurityAlert.mockRejectedValue(new Error('smtp down'));
    await expect(
      service.onEvent(admin(), await adminEvent('password_changed')),
    ).resolves.toBeUndefined();
    await adminEvent('login_success', {
      createdAt: new Date(Date.now() - 20 * MINUTE),
    });
    const fresh = await adminEvent('login_success', { userAgent: FIREFOX_MAC });
    await expect(
      service.onLoginLocated(admin(), fresh.id),
    ).resolves.toBeUndefined();
    expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(2);
  });

  it('a database failure does not throw either', async () => {
    const broken = new SecurityAlertService(
      {
        adminUser: {
          findUnique: () => Promise.reject(new Error('db gone')),
        },
      } as unknown as PrismaService,
      mailer as unknown as UserAccountMailer,
    );
    await expect(
      broken.onEvent(admin(), await adminEvent('password_changed')),
    ).resolves.toBeUndefined();
  });

  it('alert copy puts user-agent/IP only in details (a UA containing "[x](https://evil)" does not become a link)', () => {
    const alert = buildSecurityAlert({
      audience: 'admin',
      kind: 'password_changed',
      time: new Date('2026-11-02T03:00:00Z'),
      userAgent: 'Mozilla/5.0 Chrome/120 [x](https://evil)',
      ipAddress: '[y](https://evil2)',
      location: { city: '[z](https://evil3)', country: null },
    });
    const paragraphs = [...alert.id.paragraphs, ...alert.en.paragraphs].join(
      ' ',
    );
    expect(paragraphs).not.toContain('evil');
    const { html } = renderBilingualEmail({ category: 'security', ...alert });
    expect(html).not.toMatch(/href="https:\/\/evil/);
    expect(html).toContain('[y](https://evil2)');
    // The raw UA string is never shown, only "Browser · OS".
    expect(html).not.toContain('Mozilla/5.0');
  });

  it('alert copy shows the time in WIB and omits an unknown location row', () => {
    const alert = buildSecurityAlert({
      audience: 'student',
      kind: 'login',
      time: new Date('2026-11-02T03:00:00Z'),
      userAgent: CHROME_WIN,
      ipAddress: '203.0.113.5',
      location: null,
    });
    const rows = alert.id.details ?? [];
    expect(rows.find(([label]) => label === 'Lokasi')).toBeUndefined();
    const time = rows.find(([label]) => label === 'Waktu');
    expect(time?.[1]).toContain('10.00');
    expect(time?.[1]).toContain('WIB');
    expect(alert.callout?.id).toContain('Sesi Login Aktif');
  });

  describe('notification preferences', () => {
    it('PATCH admin notifications persists and GET reflects it', async () => {
      expect(await service.getAdminPreferences(adminId)).toEqual({
        enabled: true,
        newLogin: true,
        failedAttempts: true,
        securityChanges: true,
      });
      const patched = await service.updateAdminPreferences(adminId, {
        newLogin: false,
        securityChanges: false,
      });
      expect(patched).toEqual({
        enabled: true,
        newLogin: false,
        failedAttempts: true,
        securityChanges: false,
      });
      expect(await service.getAdminPreferences(adminId)).toEqual(patched);
      const row = await prisma.adminUser.findUnique({ where: { id: adminId } });
      expect(row).toMatchObject({
        notifySecurityEmail: true,
        notifyNewLogin: false,
        notifySecurityChanges: false,
      });
    });
  });

  describe('turning alerts off is never silent', () => {
    const request = { headers: {}, ip: '203.0.113.9' } as never;
    const flush = () => new Promise((resolve) => setTimeout(resolve, 100));

    function adminController() {
      const db = prisma as unknown as PrismaService;
      const activity = new AdminActivityService(
        db,
        {
          record: jest.fn().mockResolvedValue(undefined),
        } as unknown as ActivityLogService,
        service,
      );
      return new AdminSecurityController(
        undefined as never,
        undefined as never,
        activity,
        undefined as never,
        service,
      );
    }

    it('admin: on -> off sends one alert (even with the master switch off) and records the event; off -> off and on -> on send nothing', async () => {
      const controller = adminController();
      const principal = { id: adminId, username: 'admin' };

      // on -> on: nothing.
      await controller.updateNotifications(
        principal,
        { newLogin: true },
        request,
      );
      await flush();
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
      expect(
        await prisma.adminSecurityEvent.count({
          where: { type: 'security_alerts_disabled' },
        }),
      ).toBe(0);

      // on -> off for the master switch: one alert even though alerts are now off.
      await controller.updateNotifications(
        principal,
        { enabled: false },
        request,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      const { to, email } = lastMail();
      expect(to).toBe('owner@example.com');
      expect(email.id.heading).toBe('Notifikasi keamanan dimatikan');
      expect(email.en.heading).toBe('Security notifications turned off');
      expect(email.id.details).toEqual(
        expect.arrayContaining([['Dimatikan', 'Semua notifikasi keamanan']]),
      );
      const events = await prisma.adminSecurityEvent.findMany({
        where: { type: 'security_alerts_disabled' },
      });
      expect(events).toHaveLength(1);
      expect(events[0].detail).toBe('enabled');

      // off -> off: nothing more.
      await controller.updateNotifications(
        principal,
        { enabled: false },
        request,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      expect(
        await prisma.adminSecurityEvent.count({
          where: { type: 'security_alerts_disabled' },
        }),
      ).toBe(1);

      // off -> on records nothing.
      await controller.updateNotifications(
        principal,
        { enabled: true },
        request,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
    });

    it('admin: turning one specific toggle off lists it in the alert', async () => {
      await adminController().updateNotifications(
        { id: adminId, username: 'admin' },
        { newLogin: false, failedAttempts: false },
        request,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      expect(lastMail().email.id.details).toEqual(
        expect.arrayContaining([['Dimatikan', 'Login baru, Percobaan gagal']]),
      );
    });

    it('student: on -> off sends one alert to the student and records the event; off -> off and on -> on send nothing', async () => {
      const db = prisma as unknown as PrismaService;
      const activity = new UserActivityService(db, service);
      const settings = new UserSettingsService(
        db,
        undefined as never,
        undefined as never,
        undefined as never,
        activity,
        undefined as never,
      );
      const meta = { ipAddress: '203.0.113.9', userAgent: CHROME_WIN };
      const count = () =>
        prisma.userSecurityEvent.count({
          where: { email: STUDENT, type: 'security_alerts_disabled' },
        });

      // First write creates the row; on -> on records nothing.
      await settings.updatePreferences(STUDENT, { notifyNewLogin: true }, meta);
      await flush();
      expect(mailer.sendSecurityAlert).not.toHaveBeenCalled();
      expect(await count()).toBe(0);

      await settings.updatePreferences(
        STUDENT,
        { notifySecurityEmail: false },
        meta,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      const { to, email } = lastMail();
      expect(to).toBe(STUDENT);
      expect(email.id.heading).toBe('Notifikasi keamanan dimatikan');
      expect(email.id.cta?.url).toBe(
        'http://localhost:3001/dashboard-mahasiswa/pengaturan',
      );
      expect(await count()).toBe(1);

      await settings.updatePreferences(
        STUDENT,
        { notifySecurityEmail: false },
        meta,
      );
      await flush();
      expect(mailer.sendSecurityAlert).toHaveBeenCalledTimes(1);
      expect(await count()).toBe(1);
    });
  });

  describe('activity service wiring', () => {
    const alerts = { onEvent: jest.fn(), onLoginLocated: jest.fn() };
    beforeEach(() => {
      alerts.onEvent.mockReset().mockResolvedValue(undefined);
      alerts.onLoginLocated.mockReset().mockResolvedValue(undefined);
    });

    it('admin record(): security change -> onEvent; private-IP login -> onLoginLocated at once', async () => {
      const activity = new AdminActivityService(
        prisma as unknown as PrismaService,
        {
          record: jest.fn().mockResolvedValue(undefined),
        } as unknown as ActivityLogService,
        alerts as unknown as SecurityAlertService,
      );
      await activity.record(adminId, 'password_changed', {
        ipAddress: '10.0.0.1',
        userAgent: CHROME_WIN,
      });
      await activity.record(adminId, 'login_success', {
        ipAddress: '10.0.0.1',
        userAgent: CHROME_WIN,
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(alerts.onEvent).toHaveBeenCalledTimes(1);
      expect(alerts.onEvent.mock.calls[0][0]).toEqual({
        kind: 'admin',
        adminId,
      });
      expect(alerts.onEvent.mock.calls[0][1]).toMatchObject({
        type: 'password_changed',
      });
      expect(alerts.onLoginLocated).toHaveBeenCalledTimes(1);
    });

    it('user record(): failure -> onEvent; a failing alert never breaks record()', async () => {
      alerts.onEvent.mockRejectedValue(new Error('boom'));
      const activity = new UserActivityService(
        prisma as unknown as PrismaService,
        alerts as unknown as SecurityAlertService,
      );
      await expect(
        activity.record(STUDENT, 'mfa_failed', { userAgent: CHROME_WIN }),
      ).resolves.toBeUndefined();
      await new Promise((resolve) => setImmediate(resolve));
      expect(alerts.onEvent).toHaveBeenCalledTimes(1);
      expect(alerts.onEvent.mock.calls[0][0]).toEqual({
        kind: 'user',
        email: STUDENT,
      });
    });
  });

  describe('settleWithin', () => {
    afterEach(() => jest.useRealTimers());

    it('resolves when the work does, clearing its timer', async () => {
      jest.useFakeTimers();
      let finish!: () => void;
      const work = new Promise<void>((resolve) => (finish = resolve));
      const settled = jest.fn();
      void settleWithin(work, 5000).then(settled);
      finish();
      await Promise.resolve();
      await Promise.resolve();
      expect(settled).toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('gives up after the timeout and swallows rejection', async () => {
      jest.useFakeTimers();
      const settled = jest.fn();
      void settleWithin(new Promise(() => undefined), 5000).then(settled);
      jest.advanceTimersByTime(4999);
      await Promise.resolve();
      expect(settled).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      await Promise.resolve();
      expect(settled).toHaveBeenCalled();
      await expect(
        settleWithin(Promise.reject(new Error('x')), 5000),
      ).resolves.toBeUndefined();
    });
  });
});
