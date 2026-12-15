import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SiteSettingsController } from './site-settings.controller';
import { SiteSettingsService } from './site-settings.service';

// Real controller + DTO validation (same ValidationPipe options as main.ts)
// over an in-memory store, with the admin guard switchable.
describe('Page themes settings over HTTP', () => {
  let app: INestApplication;
  let adminAllowed = true;
  const store = new Map<string, string>();
  const prisma = {
    siteSetting: {
      findUnique: jest.fn(({ where }: { where: { key: string } }) => {
        const value = store.get(where.key);
        return Promise.resolve(
          value === undefined ? null : { key: where.key, value },
        );
      }),
      upsert: jest.fn(
        ({
          where,
          create,
        }: {
          where: { key: string };
          create: { value: string };
        }) => {
          store.set(where.key, create.value);
          return Promise.resolve();
        },
      ),
    },
  };
  const defaults = {
    home: { enabled: ['classic', 'window'], default: 'classic' },
    about: { enabled: ['city', 'ocean'], default: 'city' },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SiteSettingsController],
      providers: [
        {
          provide: SiteSettingsService,
          useValue: new SiteSettingsService(prisma as never),
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => adminAllowed })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => {
    store.clear();
    adminAllowed = true;
  });

  it('serves the defaults to anyone when nothing was saved', async () => {
    adminAllowed = false;
    await request(app.getHttpServer())
      .get('/site-settings/page-themes')
      .expect(200)
      .expect(defaults);
  });

  it('lets an admin save one page and serves the merged result publicly', async () => {
    await request(app.getHttpServer())
      .patch('/site-settings/page-themes')
      .send({ about: { enabled: ['ocean'], default: 'ocean' } })
      .expect(200)
      .expect({
        home: defaults.home,
        about: { enabled: ['ocean'], default: 'ocean' },
      });
    adminAllowed = false;
    await request(app.getHttpServer())
      .get('/site-settings/page-themes')
      .expect(200)
      .expect({
        home: defaults.home,
        about: { enabled: ['ocean'], default: 'ocean' },
      });
  });

  it('refuses a save without an admin login and stores nothing', async () => {
    adminAllowed = false;
    await request(app.getHttpServer())
      .patch('/site-settings/page-themes')
      .send({ home: { enabled: ['classic'], default: 'classic' } })
      .expect(403);
    expect(store.size).toBe(0);
  });

  it.each([
    [
      'an unknown theme',
      { home: { enabled: ['classic', 'neon'], default: 'classic' } },
    ],
    [
      'a theme of the other page',
      { about: { enabled: ['classic'], default: 'classic' } },
    ],
    ['an empty enabled list', { home: { enabled: [], default: 'window' } }],
    [
      'a repeated theme',
      { about: { enabled: ['city', 'city'], default: 'city' } },
    ],
    [
      'a default that is not enabled',
      { home: { enabled: ['classic'], default: 'window' } },
    ],
    ['a missing default', { home: { enabled: ['classic'] } }],
    [
      'a non-array enabled',
      { home: { enabled: 'classic', default: 'classic' } },
    ],
    ['an unknown page', { blog: { enabled: ['a'], default: 'a' } }],
    [
      'an unknown field',
      { home: { enabled: ['classic'], default: 'classic', x: 1 } },
    ],
  ])('refuses %s with 400 and stores nothing', async (_name, body) => {
    await request(app.getHttpServer())
      .patch('/site-settings/page-themes')
      .send(body)
      .expect(400);
    expect(store.size).toBe(0);
  });

  it('serves the defaults when the stored value is corrupt', async () => {
    store.set('pageThemes', '{nope');
    await request(app.getHttpServer())
      .get('/site-settings/page-themes')
      .expect(200)
      .expect(defaults);
  });
});
