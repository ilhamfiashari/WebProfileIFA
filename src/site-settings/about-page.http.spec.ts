import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SiteSettingsController } from './site-settings.controller';
import { SiteSettingsService } from './site-settings.service';

// Runs the real controller + DTO validation (same ValidationPipe options as
// main.ts) against an in-memory store, with the admin guard switchable.
describe('About page settings over HTTP', () => {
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

  it('serves empty overrides to anyone when nothing was saved', async () => {
    await request(app.getHttpServer())
      .get('/site-settings/about-page')
      .expect(200)
      .expect({ id: {}, en: {} });
  });

  it('saves valid overrides and then serves them publicly', async () => {
    const body = {
      id: { heroAccent: 'di bidang riset.' },
      en: {
        topics: [
          {
            title: 'Artificial intelligence',
            detail: 'ML.',
            image: 'selected-topics',
          },
        ],
      },
    };
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send(body)
      .expect(200);
    await request(app.getHttpServer())
      .get('/site-settings/about-page')
      .expect(200)
      .expect({ id: body.id, en: body.en });
  });

  it('saves steganography project previews, drafts included, for the admin', async () => {
    const body = {
      en: {
        stego: 'Steganography projects',
        stegoProjects: [
          {
            title: 'Ninja',
            medium: 'Video',
            summary: 'Hidden in landing order.',
            method: 'Landing sequence.',
            image: 'ninja',
            published: true,
          },
          {
            title: 'Draft',
            medium: 'Audio',
            summary: 's',
            method: 'm',
            image: 'cat',
            published: false,
          },
        ],
      },
    };
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send(body)
      .expect(200);
    await request(app.getHttpServer())
      .get('/site-settings/about-page/admin')
      .expect(200)
      .expect({ id: {}, en: body.en });
  });

  const project = (image: string, published: boolean) => ({
    title: image,
    medium: 'Video',
    summary: 's',
    method: 'm',
    image,
    published,
  });

  it('never serves draft projects publicly, but gives them to the admin', async () => {
    const body = {
      en: { stegoProjects: [project('ninja', true), project('cat', false)] },
    };
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send(body)
      .expect(200);

    const publicRes = await request(app.getHttpServer())
      .get('/site-settings/about-page')
      .expect(200);
    expect(publicRes.body.en.stegoProjects).toEqual([project('ninja', true)]);
    expect(JSON.stringify(publicRes.body)).not.toContain('"cat"');

    const adminRes = await request(app.getHttpServer())
      .get('/site-settings/about-page/admin')
      .expect(200);
    expect(adminRes.body.en.stegoProjects).toHaveLength(2);
  });

  it('removes the whole section from the public response when switched off', async () => {
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send({
        id: { stegoProjects: [project('ninja', true)] },
        stegoEnabled: false,
      })
      .expect(200);
    const publicRes = await request(app.getHttpServer())
      .get('/site-settings/about-page')
      .expect(200);
    expect(publicRes.body.stegoEnabled).toBe(false);
    expect(publicRes.body.id.stegoProjects).toBeUndefined();
    const adminRes = await request(app.getHttpServer())
      .get('/site-settings/about-page/admin')
      .expect(200);
    expect(adminRes.body.id.stegoProjects).toHaveLength(1);
  });

  it('keeps the admin read and the switch behind the admin guard', async () => {
    adminAllowed = false;
    await request(app.getHttpServer())
      .get('/site-settings/about-page/admin')
      .expect(403);
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send({ stegoEnabled: false })
      .expect(403);
    expect(store.size).toBe(0);
  });

  it('refuses a switch that is not a boolean', async () => {
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send({ stegoEnabled: 'no' })
      .expect(400);
    expect(store.size).toBe(0);
  });

  it('refuses a save from a non-admin and stores nothing', async () => {
    adminAllowed = false;
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send({ id: { heroAccent: 'x' } })
      .expect(403);
    expect(store.size).toBe(0);
  });

  it.each([
    [
      'a topic image that tries to leave the folder',
      {
        id: {
          topics: [{ title: 'a', detail: 'b', image: '../../etc/passwd' }],
        },
      },
    ],
    [
      'a stego image that tries to leave the folder',
      {
        id: {
          stegoProjects: [
            {
              title: 'a',
              medium: 'b',
              summary: 'c',
              method: 'd',
              image: '../x',
              published: true,
            },
          ],
        },
      },
    ],
    [
      'a stego project without the published flag',
      {
        id: {
          stegoProjects: [
            {
              title: 'a',
              medium: 'b',
              summary: 'c',
              method: 'd',
              image: 'ninja',
            },
          ],
        },
      },
    ],
    ['an unknown field', { id: { heroLead: 'x', evil: 1 } }],
    ['an unknown language', { fr: { heroLead: 'x' } }],
    ['a text that is too long', { id: { heroLead: 'x'.repeat(301) } }],
    [
      'too many education rows',
      {
        id: {
          educationHistory: Array.from({ length: 11 }, () => ({
            degree: 'a',
            institution: 'b',
            field: 'c',
            years: 'd',
          })),
        },
      },
    ],
    ['a value of the wrong type', { id: { heroLead: 123 } }],
  ])('rejects %s with 400 and stores nothing', async (_name, body) => {
    await request(app.getHttpServer())
      .patch('/site-settings/about-page')
      .send(body)
      .expect(400);
    expect(store.size).toBe(0);
  });

  describe('main menu order', () => {
    it('serves the default order with "about" first, to anyone', async () => {
      const res = await request(app.getHttpServer())
        .get('/site-settings/menu-order')
        .expect(200);
      expect(res.body.order[0]).toBe('about');
    });

    it('lets an admin save a new order and serves it back', async () => {
      await request(app.getHttpServer())
        .patch('/site-settings/menu-order')
        .send({ order: ['blogs', 'about'] })
        .expect(200);
      const res = await request(app.getHttpServer())
        .get('/site-settings/menu-order')
        .expect(200);
      expect(res.body.order.slice(0, 2)).toEqual(['blogs', 'about']);
    });

    it('refuses non-admins, unknown keys and repeated keys', async () => {
      adminAllowed = false;
      await request(app.getHttpServer())
        .patch('/site-settings/menu-order')
        .send({ order: ['about'] })
        .expect(403);
      adminAllowed = true;
      await request(app.getHttpServer())
        .patch('/site-settings/menu-order')
        .send({ order: ['about', 'nope'] })
        .expect(400);
      await request(app.getHttpServer())
        .patch('/site-settings/menu-order')
        .send({ order: ['about', 'about'] })
        .expect(400);
      expect(store.size).toBe(0);
    });
  });
});
