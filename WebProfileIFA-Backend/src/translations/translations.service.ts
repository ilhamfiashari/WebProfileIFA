import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  MAX_FIELD_LENGTH,
  TRANSLATABLE,
  TRANSLATION_LOCALES,
  type TranslatableEntity,
} from './translations.config';

type Fields = Record<string, string>;

@Injectable()
export class TranslationsService {
  constructor(private readonly prisma: PrismaService) {}

  private entity(name: string): TranslatableEntity {
    // hasOwn: "constructor" and friends must not resolve to inherited values.
    if (!Object.prototype.hasOwnProperty.call(TRANSLATABLE, name)) {
      throw new NotFoundException(`Unknown content type "${name}"`);
    }
    return TRANSLATABLE[name];
  }

  private locale(value: string | undefined): string {
    const locale = value ?? 'en';
    if (!(TRANSLATION_LOCALES as readonly string[]).includes(locale)) {
      throw new BadRequestException('Unsupported language.');
    }
    return locale;
  }

  private parse(raw: string): Fields {
    try {
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== 'object') return {};
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).filter(
          ([, text]) => typeof text === 'string' && text.length > 0,
        ),
      ) as Fields;
    } catch {
      return {};
    }
  }

  /**
   * Public: every translation of one content type, keyed by record id. Drafts
   * are left out so an unpublished record's English text never leaks.
   */
  async listPublic(entityName: string, localeParam?: string) {
    const entity = this.entity(entityName);
    const locale = this.locale(localeParam);
    const rows = await this.prisma.contentTranslation.findMany({
      where: { entity: entityName, locale },
    });
    if (rows.length === 0) return {};

    let allowed: Set<string> | null = null;
    if (entity.model && entity.hasPublished) {
      const delegate = this.prisma[entity.model] as unknown as {
        findMany(args: unknown): Promise<{ id: string }[]>;
      };
      const published = await delegate.findMany({
        where: { id: { in: rows.map((row) => row.entityId) }, published: true },
        select: { id: true },
      });
      allowed = new Set(published.map((item) => item.id));
    }

    const result: Record<string, Fields> = {};
    for (const row of rows) {
      if (allowed && !allowed.has(row.entityId)) continue;
      const fields = this.parse(row.fields);
      if (Object.keys(fields).length > 0) result[row.entityId] = fields;
    }
    return result;
  }

  async getForAdmin(entityName: string, id: string, localeParam?: string) {
    this.entity(entityName);
    const locale = this.locale(localeParam);
    const row = await this.prisma.contentTranslation.findUnique({
      where: {
        entity_entityId_locale: { entity: entityName, entityId: id, locale },
      },
    });
    return { fields: row ? this.parse(row.fields) : {} };
  }

  async save(
    entityName: string,
    id: string,
    input: Record<string, unknown>,
    localeParam?: string,
  ) {
    const entity = this.entity(entityName);
    const locale = this.locale(localeParam);

    if (entity.model) {
      const delegate = this.prisma[entity.model] as unknown as {
        findUnique(args: unknown): Promise<unknown>;
      };
      const exists = await delegate.findUnique({ where: { id } });
      if (!exists) throw new NotFoundException('Record not found.');
    } else if (id.length === 0 || id.length > 64) {
      throw new BadRequestException('Invalid id.');
    }

    const fields: Fields = {};
    for (const [key, value] of Object.entries(input)) {
      if (!entity.fields.includes(key)) {
        throw new BadRequestException(`Field "${key}" can't be translated.`);
      }
      if (typeof value !== 'string') {
        throw new BadRequestException(`Field "${key}" must be text.`);
      }
      if (value.length > MAX_FIELD_LENGTH) {
        throw new BadRequestException(`Field "${key}" is too long.`);
      }
      if (value.trim().length > 0) fields[key] = value;
    }

    const where = {
      entity_entityId_locale: { entity: entityName, entityId: id, locale },
    };
    if (Object.keys(fields).length === 0) {
      await this.prisma.contentTranslation.deleteMany({
        where: { entity: entityName, entityId: id, locale },
      });
      return { fields: {} };
    }
    await this.prisma.contentTranslation.upsert({
      where,
      create: {
        entity: entityName,
        entityId: id,
        locale,
        fields: JSON.stringify(fields),
      },
      update: { fields: JSON.stringify(fields) },
    });
    return { fields };
  }
}
