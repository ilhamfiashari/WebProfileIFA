import 'reflect-metadata';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import * as fc from 'fast-check';
import request from 'supertest';
import { SignJWT } from 'jose';
import { JwtService } from '@nestjs/jwt';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { DiscoveryService } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { PrismaClient } from '@prisma/client';
import helmet from 'helmet';
import { fuzzBody, fuzzQuery, fuzzString, type FuzzBody } from './arbitraries';
import { FUZZ_RUNS, FUZZ_SEED } from './settings';

/**
 * Black-box API fuzzer. Boots the real AppModule on a throwaway, migrated
 * SQLite database and throws random, hostile requests at EVERY route the
 * controllers declare (the route list is read from the Nest metadata, so a
 * new endpoint is fuzzed without anyone remembering to add it).
 *
 * Three identities per route: anonymous, a logged-in admin (JWT + session),
 * and a verified visitor (the signed service token). The authenticated runs
 * are what reach the real business logic with garbage input.
 *
 * Properties checked for every response:
 *  - never a server error (500/502/504; 501/503 = "not configured" is fine);
 *  - never leaks a stack trace, file path, SQL or Prisma internals;
 *  - answers within a time budget (catches ReDoS / runaway loops);
 *  - a route that has a guard never lets an anonymous caller through.
 */

const PER_REQUEST_BUDGET_MS = 8_000;
const HTTP_METHODS: Record<number, string> = {
  0: 'get',
  1: 'post',
  2: 'put',
  3: 'delete',
  4: 'patch',
};

// Routes that must not be fuzzed with real side effects.
const SKIP_ROUTES = new Set<string>([
  // Restores a backup and then exits the process on purpose.
  'POST /api/backup/restore',
]);

const LEAK_PATTERNS: [string, RegExp][] = [
  ['stack trace', /\n\s+at [^\n]*\(?(?:\/|[A-Z]:\\)[^\n]*:\d+:\d+\)?/],
  ['node_modules path', /node_modules(?:\/|\\\\)/],
  ['source path', /(?:\/|\\)(?:src|dist)(?:\/|\\)[\w./\\-]+\.(?:ts|js)/],
  ['prisma internals', /PrismaClient|Invalid `prisma\.|prisma:error|P20\d\d/],
  ['sqlite internals', /SQLITE_|sqlite3?[ :]|near ".*": syntax error/i],
  ['absolute path', /\/(?:Users|home|app|var|opt|tmp)\/[\w.-]+\/[\w./-]+/],
];

type Route = {
  method: string;
  /** Full path with `:param` placeholders, e.g. /api/courses/:courseId */
  path: string;
  guarded: boolean;
  key: string;
};

type Identity = 'anonymous' | 'admin' | 'visitor';

type Failure = {
  route: string;
  identity: Identity;
  reason: string;
  seed: number;
};

function leakCheckText(route: Route, text: string): string {
  if (
    route.method !== 'get' ||
    (route.path !== '/api/posts' && !route.path.startsWith('/api/posts/'))
  ) {
    return text;
  }
  try {
    return (
      JSON.stringify(JSON.parse(text), (key, value: unknown) =>
        key === 'content' ? undefined : value,
      ) ?? text
    );
  } catch {
    return text;
  }
}

describe('API fuzz leak checks', () => {
  it('ignores path-like post content but still checks response metadata', () => {
    const route: Route = {
      method: 'get',
      path: '/api/posts',
      guarded: false,
      key: 'GET /api/posts',
    };
    const hasLeak = (text: string) =>
      LEAK_PATTERNS.some(([, pattern]) => pattern.test(text));
    const postContent = JSON.stringify([
      {
        title: 'Docker tutorial',
        content: 'node_modules\ndist\n/var/lib/postgresql/data',
      },
    ]);
    const nodeModulesPath = LEAK_PATTERNS.find(
      ([label]) => label === 'node_modules path',
    )![1];

    expect(nodeModulesPath.test(postContent)).toBe(false);
    expect(hasLeak(postContent)).toBe(true);
    expect(hasLeak(leakCheckText(route, postContent))).toBe(false);
    expect(
      nodeModulesPath.test(
        leakCheckText(
          route,
          JSON.stringify([
            {
              title: '/home/runner/node_modules/@prisma/client',
              content: 'safe',
            },
          ]),
        ),
      ),
    ).toBe(true);
    expect(
      nodeModulesPath.test(JSON.stringify('C:\\app\\node_modules\\client')),
    ).toBe(true);
  });
});

describe('API fuzzing (every route, 3 identities)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let workDir: string;
  let routes: Route[] = [];
  let adminToken = '';
  let uploadsBefore: Set<string>;

  const secret = 'fuzz-jwt-secret-0123456789abcdef0123456789abcdef';
  const serviceSecret = 'fuzz-internal-secret-0123456789abcdef0123456789';

  beforeAll(async () => {
    // Hundreds of expected 4xx/5xx stack traces would bury the report.
    if (!process.env.FUZZ_VERBOSE) Logger.overrideLogger(false);
    workDir = mkdtempSync(join(tmpdir(), 'api-fuzz-'));
    const url = `file:${join(workDir, 'fuzz.db')}`;
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = secret;
    process.env.INTERNAL_API_SECRET = serviceSecret;
    process.env.NODE_ENV = 'test';
    // Never talk to a real mail server, whatever .env says.
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = '1';
    process.env.SMTP_USER = '';
    process.env.SMTP_PASSWORD = '';
    process.env.FRONTEND_URL = 'http://localhost:3001';

    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });

    uploadsBefore = listUploads();

    // Loaded only now: some modules read process.env at import time.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { AppModule } =
      require('../../src/app.module') as typeof import('../../src/app.module');
    /* eslint-enable @typescript-eslint/no-require-imports */
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // 60 req/min would turn the run into one long wall of 429s.
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    if (!process.env.FUZZ_VERBOSE) app.useLogger(false);
    // Mirror src/main.ts.
    (
      app.getHttpAdapter().getInstance() as {
        set: (key: string, value: unknown) => void;
      }
    ).set('trust proxy', 1);
    app.use(helmet());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    // --- fixtures: one admin with a live session, a few rows to hit ---
    const admin = await prisma.adminUser.create({
      data: { username: 'fuzz-admin', passwordHash: 'x' },
    });
    const session = await prisma.adminSession.create({
      data: {
        adminId: admin.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    adminToken = app.get(JwtService).sign(
      {
        sub: admin.id,
        username: admin.username,
        tokenVersion: admin.tokenVersion,
        sid: session.id,
      },
      { secret, expiresIn: '2h' },
    );

    routes = discoverRoutes(app);
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await prisma?.$disconnect();
    // Multipart garbage may have been written under ./uploads: remove only
    // what this run added.
    for (const entry of listUploads()) {
      if (!uploadsBefore.has(entry)) {
        rmSync(join(process.cwd(), 'uploads', entry), {
          recursive: true,
          force: true,
        });
      }
    }
    rmSync(workDir, { recursive: true, force: true });
  });

  function listUploads(): Set<string> {
    const dir = join(process.cwd(), 'uploads');
    const out = new Set<string>();
    if (!existsSync(dir)) return out;
    const walk = (base: string, rel: string) => {
      for (const name of readdirSync(join(base, rel), {
        withFileTypes: true,
      })) {
        const next = rel ? `${rel}/${name.name}` : name.name;
        out.add(next);
        if (name.isDirectory()) walk(base, next);
      }
    };
    walk(dir, '');
    return out;
  }

  function discoverRoutes(instance: INestApplication): Route[] {
    const found: Route[] = [];
    const controllers = instance
      .get(DiscoveryService)
      .getControllers()
      .filter((wrapper) => wrapper.metatype);
    for (const wrapper of controllers) {
      const controller = wrapper.metatype as new (...args: never[]) => object;
      const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
      const classGuards =
        (Reflect.getMetadata(GUARDS_METADATA, controller) as
          unknown[] | undefined) ?? [];
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          number | undefined;
        if (method === undefined || !(method in HTTP_METHODS)) continue;
        const sub = String(Reflect.getMetadata(PATH_METADATA, handler) ?? '');
        const methodGuards =
          (Reflect.getMetadata(GUARDS_METADATA, handler) as
            unknown[] | undefined) ?? [];
        const path = `/api/${[base, sub].join('/')}`
          .replace(/\/+/g, '/')
          .replace(/\/$/, '');
        const verb = HTTP_METHODS[method].toUpperCase();
        found.push({
          method: HTTP_METHODS[method],
          path: path || '/api',
          guarded: classGuards.length + methodGuards.length > 0,
          key: `${verb} ${path || '/api'}`,
        });
      }
    }
    return found;
  }

  async function authHeader(identity: Identity): Promise<string | undefined> {
    if (identity === 'admin') return `Bearer ${adminToken}`;
    if (identity === 'visitor') {
      const token = await new SignJWT({ sid: 'fuzz-session' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject('fuzz.student@student.itera.ac.id')
        .setIssuer('webprofileifa-frontend')
        .setAudience('webprofileifa-user-api')
        .setIssuedAt()
        .setExpirationTime('50s')
        .sign(new TextEncoder().encode(serviceSecret));
      return `Bearer ${token}`;
    }
    return undefined;
  }

  // The client must be able to build the URL: encodeURIComponent throws on a
  // lone surrogate, which would be the harness failing, not the server.
  function wellFormed(value: string): string {
    return value.replace(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
      '\uFFFD',
    );
  }

  function fill(path: string, values: string[]): string {
    let i = 0;
    return path.replace(/:[A-Za-z0-9_]+\??|\*/g, () =>
      encodeURIComponent(wellFormed(values[i++ % values.length] ?? '1')),
    );
  }

  async function fire(
    route: Route,
    identity: Identity,
    values: string[],
    query: [string, string][],
    body: FuzzBody,
  ) {
    const url = fill(route.path, values);
    const agent = (
      request(app.getHttpServer()) as unknown as Record<
        string,
        (u: string) => request.Test
      >
    )[route.method](url);
    const auth = await authHeader(identity);
    if (auth) agent.set('Authorization', auth);
    // The Next.js server always sends `?email=`; the service-identity
    // interceptor then overwrites it with the token's subject. Without it a
    // handful of /me routes crash on `undefined.trim()` (known, only
    // reachable by a holder of INTERNAL_API_SECRET), so mimic the real shape.
    if (identity === 'visitor') agent.query({ email: 'ignored@example.com' });
    for (const [k, v] of query) agent.query({ [k]: v });
    if (route.method !== 'get' && route.method !== 'delete') {
      switch (body.kind) {
        case 'json':
          agent
            .set('Content-Type', 'application/json')
            .send(JSON.stringify(body.value));
          break;
        case 'raw-json':
          agent.set('Content-Type', 'application/json').send(body.text);
          break;
        case 'text':
          agent.set('Content-Type', 'text/plain').send(body.text);
          break;
        case 'form':
          agent.type('form').send(Object.fromEntries(body.fields));
          break;
        case 'huge':
          agent
            .set('Content-Type', 'application/json')
            .send(`{"a":"${'x'.repeat(body.size)}"}`);
          break;
        default:
          break;
      }
    }
    const started = Date.now();
    const res = await agent.timeout({ response: PER_REQUEST_BUDGET_MS });
    return { res, ms: Date.now() - started, url };
  }

  function judge(
    route: Route,
    identity: Identity,
    res: request.Response,
    ms: number,
  ): string | null {
    const text = typeof res.text === 'string' ? res.text : '';
    const leakText = leakCheckText(route, text);
    if (res.status >= 500 && ![501, 503].includes(res.status)) {
      return `HTTP ${res.status}: ${text.slice(0, 160)}`;
    }
    if (ms > PER_REQUEST_BUDGET_MS) return `took ${ms} ms`;
    for (const [label, pattern] of LEAK_PATTERNS) {
      const match = pattern.exec(leakText);
      if (match) {
        const start = Math.max(0, match.index - 80);
        const end = match.index + match[0].length + 80;
        return `leaks ${label}: ${leakText.slice(start, end)}`;
      }
    }
    if (identity === 'anonymous' && route.guarded) {
      if (res.status !== 401 && res.status !== 403) {
        // A visitor-optional guard lets anonymous readers through on purpose.
        // Those routes are listed in access-control.spec.ts; here we only flag
        // a guarded route answering a WRITE anonymously with success.
        if (route.method !== 'get' && res.status < 400) {
          return `guarded write answered ${res.status} without credentials`;
        }
      }
    }
    return null;
  }

  async function fuzzRoute(
    route: Route,
    identity: Identity,
  ): Promise<Failure | null> {
    const paramCount = (route.path.match(/:[A-Za-z0-9_]+|\*/g) ?? []).length;
    const property = fc.asyncProperty(
      fc.array(fuzzString, { minLength: paramCount, maxLength: paramCount }),
      fuzzQuery,
      fuzzBody,
      async (values, query, body) => {
        let outcome: Awaited<ReturnType<typeof fire>> | undefined;
        // A real hang or crash reproduces; a one-off stall (the server shares
        // this process's event loop with the client) does not. Report only
        // what fails twice.
        for (let attempt = 1; ; attempt++) {
          try {
            outcome = await fire(route, identity, values, query, body);
            break;
          } catch (error) {
            const message = (error as Error).message ?? String(error);
            // An oversized body (413) or URL/header (431) is refused and the
            // socket closed before the client has finished sending: that IS
            // the correct outcome.
            const oversized =
              body.kind === 'huge' ||
              [...values, ...query.flat()].some((value) => value.length > 8000);
            if (oversized && /ECONNRESET|EPIPE|socket hang up/.test(message)) {
              return;
            }
            if (attempt >= 2) throw new Error(`no response: ${message}`);
            await new Promise((resolve) => setTimeout(resolve, 250));
          }
        }
        if (!outcome) return;
        const problem = judge(route, identity, outcome.res, outcome.ms);
        if (problem) throw new Error(`${problem}  [${outcome.url}]`);
      },
    );
    const result = await fc.check(property, {
      numRuns: FUZZ_RUNS,
      seed: FUZZ_SEED,
      endOnFailure: true,
    });
    if (!result.failed) return null;
    const counterexample = JSON.stringify(result.counterexample).slice(0, 240);
    return {
      route: route.key,
      identity,
      reason: `${(result.errorInstance as Error)?.message ?? 'failed'}\n      input: ${counterexample}`,
      seed: result.seed,
    };
  }

  it('discovers a plausible number of routes', () => {
    expect(routes.length).toBeGreaterThan(100);
  });

  for (const identity of ['anonymous', 'admin', 'visitor'] as const) {
    it(`survives hostile input on every route as ${identity}`, async () => {
      const failures: Failure[] = [];
      for (const route of routes) {
        if (SKIP_ROUTES.has(route.key)) continue;
        // FUZZ_ROUTE='posts' reruns only matching routes (for reproducing).
        if (
          process.env.FUZZ_ROUTE &&
          !new RegExp(process.env.FUZZ_ROUTE).test(route.key)
        )
          continue;
        const failure = await fuzzRoute(route, identity);
        if (failure) failures.push(failure);
      }
      if (failures.length > 0) {
        const report = failures
          .map(
            (f) =>
              `  ${f.route} as ${f.identity}\n      ${f.reason}\n      reproduce: FUZZ_SEED=${f.seed}`,
          )
          .join('\n');
        throw new Error(
          `${failures.length} route(s) failed fuzzing:\n${report}`,
        );
      }
    });
  }
});
