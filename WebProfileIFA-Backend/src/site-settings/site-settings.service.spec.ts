import { BadRequestException } from '@nestjs/common';
import { MAIN_MENU_KEYS } from './menu-keys';
import { SiteSettingsService } from './site-settings.service';

const HOUR_MS = 60 * 60 * 1000;

function row(settings: object) {
  return { key: 'maintenanceMode', value: JSON.stringify(settings) };
}

describe('SiteSettingsService maintenance mode', () => {
  const prisma = {
    siteSetting: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const service = new SiteSettingsService(prisma as never);
  const base = { message: 'm', adminBypass: true };

  beforeEach(() => jest.resetAllMocks());

  it('switches maintenance off and persists it once endAt has passed', async () => {
    const stored = row({
      ...base,
      enabled: true,
      endAt: new Date(Date.now() - HOUR_MS).toISOString(),
    });
    prisma.siteSetting.findUnique.mockResolvedValue(stored);

    const result = await service.getMaintenanceSettings();

    expect(result.enabled).toBe(false);
    expect(prisma.siteSetting.updateMany).toHaveBeenCalledWith({
      where: { key: 'maintenanceMode', value: stored.value },
      data: { value: expect.stringContaining('"enabled":false') },
    });
  });

  it('keeps maintenance on while endAt is still in the future', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      row({
        ...base,
        enabled: true,
        endAt: new Date(Date.now() + HOUR_MS).toISOString(),
      }),
    );

    expect((await service.getMaintenanceSettings()).enabled).toBe(true);
    expect(prisma.siteSetting.updateMany).not.toHaveBeenCalled();
  });

  it('keeps maintenance on indefinitely when there is no endAt', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      row({ ...base, enabled: true, endAt: null }),
    );

    expect((await service.getMaintenanceSettings()).enabled).toBe(true);
    expect(prisma.siteSetting.updateMany).not.toHaveBeenCalled();
  });

  it('does not touch the row when maintenance is already off', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      row({
        ...base,
        enabled: false,
        endAt: new Date(Date.now() - HOUR_MS).toISOString(),
      }),
    );

    expect((await service.getMaintenanceSettings()).enabled).toBe(false);
    expect(prisma.siteSetting.updateMany).not.toHaveBeenCalled();
  });

  it('rejects enabling maintenance with an endAt that already passed', async () => {
    await expect(
      service.setMaintenanceSettings({
        ...base,
        enabled: true,
        endAt: new Date(Date.now() - HOUR_MS).toISOString(),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.siteSetting.upsert).not.toHaveBeenCalled();
  });

  it('allows disabling maintenance even if endAt is in the past', async () => {
    const settings = {
      ...base,
      enabled: false,
      endAt: new Date(Date.now() - HOUR_MS).toISOString(),
    };
    prisma.siteSetting.findUnique.mockResolvedValue(row(settings));

    await expect(service.setMaintenanceSettings(settings)).resolves.toEqual(
      settings,
    );
    expect(prisma.siteSetting.upsert).toHaveBeenCalled();
  });
});

describe('SiteSettingsService about page overrides', () => {
  const prisma = {
    siteSetting: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const service = new SiteSettingsService(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it('returns empty overrides for both languages when nothing was saved', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    await expect(service.getAboutPage()).resolves.toEqual({ id: {}, en: {} });
  });

  it('returns what was saved, filling a missing language with {}', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue({
      key: 'aboutPage',
      value: JSON.stringify({ id: { heroAccent: 'di bidang riset.' } }),
    });
    await expect(service.getAboutPage()).resolves.toEqual({
      id: { heroAccent: 'di bidang riset.' },
      en: {},
    });
  });

  it('falls back to empty overrides when the stored value is not valid JSON', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue({
      key: 'aboutPage',
      value: '{not json',
    });
    await expect(service.getAboutPage()).resolves.toEqual({ id: {}, en: {} });
  });

  it('saves the overrides under the aboutPage key and reads them back', async () => {
    const dto = {
      en: {
        heroLead: 'Every idea…',
        topics: [{ title: 'AI', detail: 'ML', image: 'selected-topics' }],
      },
    };
    const saved = JSON.stringify({ id: {}, en: dto.en });
    prisma.siteSetting.findUnique.mockResolvedValue({
      key: 'aboutPage',
      value: saved,
    });

    const result = await service.setAboutPage(dto as never);

    expect(prisma.siteSetting.upsert).toHaveBeenCalledWith({
      where: { key: 'aboutPage' },
      create: { key: 'aboutPage', value: saved },
      update: { value: saved },
    });
    expect(result).toEqual({ id: {}, en: dto.en });
  });
});

describe('SiteSettingsService accessibility menu switch', () => {
  const prisma = { siteSetting: { findUnique: jest.fn(), upsert: jest.fn() } };
  const service = new SiteSettingsService(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it('is on by default, until an admin saves a value', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    await expect(service.getAccessibilityEnabled()).resolves.toBe(true);
  });

  it('reads back a saved "false" as off and "true" as on', async () => {
    prisma.siteSetting.findUnique.mockResolvedValueOnce({ value: 'false' });
    await expect(service.getAccessibilityEnabled()).resolves.toBe(false);
    prisma.siteSetting.findUnique.mockResolvedValueOnce({ value: 'true' });
    await expect(service.getAccessibilityEnabled()).resolves.toBe(true);
  });

  it('saves under the accessibilityEnabled key as a string', async () => {
    await expect(service.setAccessibilityEnabled(false)).resolves.toBe(false);
    expect(prisma.siteSetting.upsert).toHaveBeenCalledWith({
      where: { key: 'accessibilityEnabled' },
      create: { key: 'accessibilityEnabled', value: 'false' },
      update: { value: 'false' },
    });
  });
});

describe('SiteSettingsService main menu order', () => {
  const prisma = {
    siteSetting: { findUnique: jest.fn(), upsert: jest.fn() },
  };
  const service = new SiteSettingsService(prisma as never);
  beforeEach(() => jest.resetAllMocks());

  it('puts "about" first by default', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const { order } = await service.getMenuOrder();
    expect(order[0]).toBe('about');
    expect(order).toHaveLength(MAIN_MENU_KEYS.length);
    expect(order).toContain('virtual-lab');
  });

  it('keeps the saved order, drops unknown or repeated keys, appends the missing ones', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue({
      value: JSON.stringify(['blogs', 'evil', 'about', 'blogs']),
    });
    const { order } = await service.getMenuOrder();
    expect(order.slice(0, 2)).toEqual(['blogs', 'about']);
    expect(new Set(order).size).toBe(MAIN_MENU_KEYS.length);
    expect(order).not.toContain('evil');
  });

  it('survives a corrupt stored value', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue({ value: '{nope' });
    const { order } = await service.getMenuOrder();
    expect(order[0]).toBe('about');
  });
});

describe('SiteSettingsService page themes', () => {
  const prisma = { siteSetting: { findUnique: jest.fn(), upsert: jest.fn() } };
  const service = new SiteSettingsService(prisma as never);
  const defaults = {
    home: { enabled: ['classic', 'window'], default: 'classic' },
    about: { enabled: ['city', 'ocean'], default: 'city' },
  };
  const stored = (value: unknown) =>
    prisma.siteSetting.findUnique.mockResolvedValue({
      key: 'pageThemes',
      value: typeof value === 'string' ? value : JSON.stringify(value),
    });

  beforeEach(() => jest.resetAllMocks());

  it('offers every theme, home on "classic" and About on "city", when nothing is saved', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
  });

  it('hands out a fresh copy of the defaults each time', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const first = await service.getPageThemes();
    first.home.enabled.length = 0;
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
  });

  it('reads back what was saved', async () => {
    const saved = {
      home: { enabled: ['classic'], default: 'classic' },
      about: { enabled: ['ocean', 'city'], default: 'ocean' },
    };
    stored(saved);
    await expect(service.getPageThemes()).resolves.toEqual(saved);
  });

  it('saves under the pageThemes key as JSON and returns the result', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const next = {
      home: { enabled: ['classic'], default: 'classic' },
      about: { enabled: ['city', 'ocean'], default: 'city' },
    };
    await expect(service.setPageThemes(next)).resolves.toEqual(next);
    const value = JSON.stringify(next);
    expect(prisma.siteSetting.upsert).toHaveBeenCalledWith({
      where: { key: 'pageThemes' },
      create: { key: 'pageThemes', value },
      update: { value },
    });
  });

  it('merges a one-page update with the stored value', async () => {
    stored({
      home: { enabled: ['classic'], default: 'classic' },
      about: defaults.about,
    });
    const result = await service.setPageThemes({
      about: { enabled: ['ocean'], default: 'ocean' },
    });
    expect(result).toEqual({
      home: { enabled: ['classic'], default: 'classic' },
      about: { enabled: ['ocean'], default: 'ocean' },
    });
    expect(
      JSON.parse(prisma.siteSetting.upsert.mock.calls[0][0].create.value),
    ).toEqual(result);
  });

  it('merges a one-page update with the defaults when nothing is stored', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const result = await service.setPageThemes({
      home: { enabled: ['classic'], default: 'classic' },
    });
    expect(result).toEqual({
      home: { enabled: ['classic'], default: 'classic' },
      about: defaults.about,
    });
  });

  it.each([
    [
      'an unknown theme id',
      { home: { enabled: ['classic', 'neon'], default: 'classic' } },
    ],
    [
      'a theme from the other page',
      { home: { enabled: ['city'], default: 'city' } },
    ],
    ['an empty enabled list', { about: { enabled: [], default: 'city' } }],
    [
      'a repeated theme',
      { about: { enabled: ['city', 'city'], default: 'city' } },
    ],
    [
      'a default that is not enabled',
      { home: { enabled: ['classic'], default: 'window' } },
    ],
    [
      'a default that is not a known theme',
      { about: { enabled: ['city'], default: 'x' } },
    ],
  ])('rejects %s and stores nothing', async (_name, body) => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    await expect(service.setPageThemes(body)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.siteSetting.upsert).not.toHaveBeenCalled();
  });

  it('falls back to the defaults when the stored value is not valid JSON', async () => {
    stored('{nope');
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
  });

  it.each([
    ['null', 'null'],
    ['an array', '[]'],
    ['a number', '5'],
  ])(
    'falls back to the defaults when the stored value is %s',
    async (_n, raw) => {
      stored(raw);
      await expect(service.getPageThemes()).resolves.toEqual(defaults);
    },
  );

  it('falls back per page, keeping a valid page and replacing an invalid one', async () => {
    stored({
      home: { enabled: ['classic'], default: 'classic' },
      about: { enabled: ['city'], default: 'ocean' },
    });
    await expect(service.getPageThemes()).resolves.toEqual({
      home: { enabled: ['classic'], default: 'classic' },
      about: defaults.about,
    });
  });

  it('ignores stored ids that are unknown, empty, repeated or of the wrong type', async () => {
    stored({
      home: { enabled: [], default: 'window' },
      about: { enabled: ['city', 'city'], default: 'city' },
    });
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
    stored({ home: { enabled: 'classic', default: 'classic' }, about: 7 });
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
    stored({ home: { enabled: ['neon'], default: 'neon' } });
    await expect(service.getPageThemes()).resolves.toEqual(defaults);
  });
});

describe('SiteSettingsService blog newsletter & cookie consent settings', () => {
  const prisma = {
    siteSetting: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const service = new SiteSettingsService(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it('returns default blog newsletter settings when none are saved', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    await expect(service.getBlogNewsletterSettings()).resolves.toEqual({
      enabled: true,
      sendWelcomeEmail: true,
      autoNotifyOnPublish: false,
      showOnBlogList: true,
      showOnArticlePage: true,
    });
  });

  it('merges partial blog newsletter updates and persists them', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue({
      key: 'blogNewsletterSettings',
      value: JSON.stringify({ enabled: true, autoNotifyOnPublish: false }),
    });
    const updated = await service.setBlogNewsletterSettings({
      autoNotifyOnPublish: true,
      showOnBlogList: false,
    });
    expect(updated).toEqual({
      enabled: true,
      sendWelcomeEmail: true,
      autoNotifyOnPublish: true,
      showOnBlogList: false,
      showOnArticlePage: true,
    });
    expect(prisma.siteSetting.upsert).toHaveBeenCalled();
  });

  it('sanitizes cookie consent legal URLs so only local paths are stored', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const updated = await service.setCookieConsentSettings({
      enabled: true,
      privacyUrl: 'https://evil.example/phish',
      impressumUrl: '//evil.example/foo',
    });
    expect(updated).toEqual({
      enabled: true,
      privacyUrl: '/privacy',
      impressumUrl: '/impressum',
    });
  });
});

describe('SiteSettingsService social links', () => {
  const prisma = {
    siteSetting: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const service = new SiteSettingsService(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it('returns default social links when none are stored', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const links = await service.getSocialLinks();
    expect(links.some((l) => l.platform === 'github')).toBe(true);
    expect(links.some((l) => l.platform === 'threads')).toBe(true);
  });

  it('saves valid https/mailto social links and filters empty rows', async () => {
    const saved = await service.setSocialLinks({
      links: [
        {
          platform: 'github',
          label: 'GitHub',
          username: '@ilhamfiashari',
          url: 'https://github.com/ilhamfiashari',
          enabled: true,
        },
        {
          platform: 'threads',
          label: 'Threads',
          username: '@ilhamfirmanashari',
          url: 'https://www.threads.net/@ilhamfirmanashari',
          enabled: true,
        },
        {
          platform: 'x',
          label: 'X',
          username: '',
          url: '   ',
          enabled: true,
        },
      ],
    });
    expect(saved).toHaveLength(2);
    expect(prisma.siteSetting.upsert).toHaveBeenCalled();
  });

  it('rejects unsafe javascript: URLs with BadRequestException', async () => {
    await expect(
      service.setSocialLinks({
        links: [
          {
            platform: 'website',
            label: 'Bad',
            username: 'bad',
            url: 'javascript:alert(1)',
            enabled: true,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.siteSetting.upsert).not.toHaveBeenCalled();
  });
});
