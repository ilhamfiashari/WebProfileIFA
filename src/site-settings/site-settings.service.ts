import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MENU_KEYS, MenuKey } from './menu-keys';

@Injectable()
export class SiteSettingsService {
  constructor(private prisma: PrismaService) {}

  /** Every known menu key, defaulting to visible unless a row says otherwise. */
  async getMenuVisibility(): Promise<Record<MenuKey, boolean>> {
    const rows = await this.prisma.siteMenuVisibility.findMany();
    const hidden = new Set(
      rows.filter((row) => !row.visible).map((row) => row.key),
    );
    return Object.fromEntries(
      MENU_KEYS.map((key) => [key, !hidden.has(key)]),
    ) as Record<MenuKey, boolean>;
  }

  async setMenuVisibility(key: string, visible: boolean) {
    await this.prisma.siteMenuVisibility.upsert({
      where: { key },
      create: { key, visible },
      update: { visible },
    });
    return this.getMenuVisibility();
  }
}
