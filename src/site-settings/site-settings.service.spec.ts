import { BadRequestException } from '@nestjs/common';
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
