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
});
