import 'reflect-metadata';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { UserServiceGuard } from './user-account/user-service.guard';
import { OptionalUserServiceGuard } from './user-account/service-identity';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

/**
 * Access-control matrix. Every HTTP route in the API must be in exactly one
 * of the buckets below, and its real guards must match that bucket. Adding a
 * route without a guard (or moving one to a weaker bucket) fails this test —
 * it is the safety net for the "who may call this" rules.
 */

// Anyone on the internet (through the Next.js server) may call these. Each
// entry is a deliberate decision: public site content, or an endpoint that
// authenticates itself (a Google ID token, credentials, a reset token).
const PUBLIC = new Set([
  'GET /',
  // Public site content
  'GET /certifications',
  'GET /courses',
  'GET /education',
  'GET /experience',
  'GET /experience/:id',
  'GET /projects',
  'GET /projects/:slug',
  'GET /skills',
  'GET /posts',
  'GET /schedule-activities',
  // Token-authenticated, like the auth forgot/reset-password pair below
  'GET /schedule-activities/booking-invites/:token',
  'POST /schedule-activities/booking-invites/:token/respond',
  'GET /course-materials/course/:courseId',
  'GET /comments',
  'GET /translations/:entity',
  'GET /uploads/image/:filename',
  'GET /site-settings/menu-visibility',
  'GET /site-settings/menu-order',
  'GET /site-settings/code-theme',
  'GET /site-settings/featured-courses',
  'GET /site-settings/seo-defaults',
  'GET /site-settings/static-pages',
  'GET /site-settings/general',
  'GET /site-settings/maintenance',
  // Only reports whether blog comments are switched on, so the post page knows
  // whether to render the form; posting a comment needs a login, and flipping
  // the switch (PATCH) is admin-only.
  'GET /site-settings/comments-enabled',
  // Only says whether the public accessibility menu is shown; flipping it (PATCH) is admin-only.
  'GET /site-settings/accessibility-enabled',
  // Blog newsletter widget visibility & cookie consent popup config: read by public pages.
  'GET /site-settings/blog-newsletter',
  'GET /site-settings/cookie-consent',
  'GET /site-settings/social-links',
  // Which themes the home/About pages offer; every visitor needs it to pick one. Saving (PATCH) is admin-only.
  'GET /site-settings/page-themes',
  // The About page's admin-edited copy: public site content, read by every visitor.
  // Draft steganography projects are stripped server-side; the editor reads them
  // from the guarded GET /site-settings/about-page/admin instead.
  'GET /site-settings/about-page',
  // QR verification pages: anyone scanning a printed logbook, approval letter
  // or Turnitin certificate must be able to check it. Readable only with the 24-byte
  // random code from the QR (stored hashed), and only once approved.
  'GET /thesis-students/logbooks/verify/:code',
  'GET /thesis-students/approval-letters/verify/:code',
  'GET /plagiarism-checks/verify/:code',
  // Anonymous, throttled write-only endpoints
  'POST /contact',
  'POST /visitors/track',
  'POST /posts/newsletter/subscribe',
  // Token-authenticated one-click email unsubscribe (256-bit SHA-256 hashed token)
  'POST /posts/newsletter/unsubscribe/:token',
  // Authenticate themselves
  'POST /auth/login',
  'POST /auth/admin-google-login',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'POST /site-users/login', // verifies a Google ID token
]);

// Verified visitor required (signed service token).
const STUDENT = new Set([
  'POST /site-users/logout',
  'POST /comments',
  'POST /posts/:slug/like',
  'POST /posts/:slug/bookmark',
  'GET /posts/me/interactions',
  'POST /posts/newsletter/unsubscribe',
  'GET /course-materials/:id/release-info',
  'POST /course-materials/:id/verify-access-code',
  'GET /course-materials/:id/files/:fileId',
  'POST /schedule-activities/:id/self-booking',
  'GET /schedule-activities/self-bookings',
  'DELETE /schedule-activities/self-booking/:bookingId',
  'PATCH /schedule-activities/self-booking/:bookingId/seat-mode',
  'POST /feedback-reports',
  'GET /feedback-reports/me',
  'GET /feedback-reports/me/:id/screenshot',
  'GET /perwalian/me',
  'POST /perwalian/requests',
  'POST /perwalian/issues',
  'GET /perwalian/issues/me',
  'GET /perwalian/issues/me/:id/attachment',
  'GET /plagiarism-checks/me',
  'GET /plagiarism-checks/me/file',
  'GET /plagiarism-checks/me/history',
  'GET /plagiarism-checks/me/:id/file',
  'POST /plagiarism-checks/me',
  'GET /thesis-kanban/me',
  'POST /thesis-kanban/me/cards',
  'PATCH /thesis-kanban/me/cards/:cardId',
  'PATCH /thesis-kanban/me/cards/:cardId/move',
  'DELETE /thesis-kanban/me/cards/:cardId',
  'POST /thesis-kanban/me/cards/:cardId/checklists',
  'PATCH /thesis-kanban/me/cards/:cardId/checklists/:itemId',
  'DELETE /thesis-kanban/me/cards/:cardId/checklists/:itemId',
  'POST /thesis-kanban/me/cards/:cardId/comments',
]);
// Public read that is personalised only when a valid token is sent.
const OPTIONAL_STUDENT = new Set(['GET /posts/:slug']);

const controllers = (() => {
  const found: Array<new (...args: never[]) => object> = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.controller.ts')) {
        // Synchronous load of every controller found on disk: the set of
        // files is only known at run time, so a static import can't list it.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require(full) as Record<string, unknown>;
        for (const value of Object.values(mod)) {
          if (
            typeof value === 'function' &&
            Reflect.hasMetadata(PATH_METADATA, value)
          ) {
            found.push(value as never);
          }
        }
      }
    }
  };
  walk(__dirname);
  return found;
})();

type Route = { key: string; guards: unknown[] };

function routesOf(controller: new (...args: never[]) => object): Route[] {
  const prefix =
    (Reflect.getMetadata(PATH_METADATA, controller) as string) ?? '';
  const classGuards =
    (Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[]) ?? [];
  const out: Route[] = [];
  for (const name of Object.getOwnPropertyNames(controller.prototype)) {
    const handler = (controller.prototype as Record<string, unknown>)[name];
    if (typeof handler !== 'function') continue;
    const method = Reflect.getMetadata(METHOD_METADATA, handler) as
      RequestMethod | undefined;
    if (method === undefined) continue;
    const path = (Reflect.getMetadata(PATH_METADATA, handler) as string) ?? '/';
    const guards = [
      ...classGuards,
      ...(((Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[]) ??
        []) as unknown[]),
    ];
    const full = `/${[prefix, path === '/' ? '' : path]
      .join('/')
      .split('/')
      .filter(Boolean)
      .join('/')}`;
    out.push({ key: `${RequestMethod[method]} ${full}`, guards });
  }
  return out;
}

const routes = controllers.flatMap(routesOf);

describe('API access-control matrix', () => {
  it('discovers the controllers', () => {
    expect(routes.length).toBeGreaterThan(150);
  });

  it('every route is either explicitly public or guarded', () => {
    const unguarded = routes
      .filter((route) => route.guards.length === 0)
      .map((route) => route.key)
      .filter((key) => !PUBLIC.has(key));
    expect(unguarded).toEqual([]);
  });

  it('public routes are still public only where decided (no stale entries)', () => {
    const keys = new Set(routes.map((route) => route.key));
    const stale = [...PUBLIC, ...STUDENT, ...OPTIONAL_STUDENT].filter(
      (key) => !keys.has(key),
    );
    expect(stale).toEqual([]);
  });

  it('public entries really have no guard, and are not also listed elsewhere', () => {
    for (const route of routes) {
      if (PUBLIC.has(route.key)) expect(route.guards).toEqual([]);
    }
    for (const key of PUBLIC) {
      expect(STUDENT.has(key) || OPTIONAL_STUDENT.has(key)).toBe(false);
    }
  });

  it('visitor routes require the signed service token', () => {
    for (const route of routes.filter((r) => STUDENT.has(r.key))) {
      expect(route.guards).toContain(UserServiceGuard);
    }
    for (const route of routes.filter((r) => OPTIONAL_STUDENT.has(r.key))) {
      expect(route.guards).toContain(OptionalUserServiceGuard);
    }
  });

  it('everything else is admin-only (JWT), has an MFA/session guard, or uses the service token', () => {
    const other = routes.filter(
      (route) =>
        !PUBLIC.has(route.key) &&
        !STUDENT.has(route.key) &&
        !OPTIONAL_STUDENT.has(route.key),
    );
    const weak = other
      .filter(
        (route) =>
          !route.guards.some(
            (guard) =>
              guard === JwtAuthGuard ||
              guard === UserServiceGuard ||
              (typeof guard === 'function' &&
                /^(JwtMfaGuard|ActiveSessionGuard|AdminSessionGuard)/.test(
                  guard.name,
                )),
          ),
      )
      .map((route) => route.key);
    expect(weak).toEqual([]);
  });

  it('the dosen-only bimbingan tools are admin-only (JWT)', () => {
    const keys = [
      'POST /thesis-students/progress/:progressId/reopen-edit',
      'POST /thesis-students/bookings/:bookingId/late-fill',
      'POST /thesis-students/:id/bimbingan-unblock',
      'GET /schedule-activities/admin/sessions',
      'POST /schedule-activities/:id/bookings/extra',
      'PATCH /schedule-activities/:id/bookings/:bookingId/restore',
      'POST /schedule-activities/manual-sessions',
      'GET /posts/admin/:slug/revisions',
      'GET /posts/admin/:slug/revisions/:revisionId',
      'POST /posts/admin/:slug/revisions/:revisionId/restore',
      'GET /thesis-kanban/admin/overview',
      'GET /thesis-kanban/admin/students/:studentId',
      'POST /thesis-kanban/admin/students/:studentId/cards',
      'PATCH /thesis-kanban/admin/students/:studentId/cards/:cardId/move',
      'POST /thesis-kanban/admin/students/:studentId/cards/:cardId/comments',
    ];
    for (const key of keys) {
      const route = routes.find((item) => item.key === key);
      expect({ key, found: !!route }).toEqual({ key, found: true });
      expect(route!.guards).toContain(JwtAuthGuard);
      expect(PUBLIC.has(key) || STUDENT.has(key)).toBe(false);
    }
  });

  it('admin-looking paths are never left to a visitor-level guard', () => {
    const bad = routes
      .filter((route) => /\/admin(\/|$)/.test(route.key))
      .filter((route) => !route.guards.includes(JwtAuthGuard))
      .map((route) => route.key);
    // /auth/admin-google-login authenticates itself and is listed as public.
    expect(bad.filter((key) => !PUBLIC.has(key))).toEqual([]);
  });
});
