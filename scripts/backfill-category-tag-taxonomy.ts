import 'dotenv/config';
import { readFileSync } from 'fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type LegacyPost = {
  id: string;
  slug: string;
  categories: string | null;
  tags: string | null;
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function splitList(value: string | null): string[] {
  return (value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

// One-off migration: converts the old comma-separated Post.categories /
// Post.tags strings (captured to JSON before the columns were dropped in the
// add_category_tag_taxonomy migration) into real Category/Tag rows, linked
// back to their posts. Safe to re-run: upserts by slug and reconnects.
async function main() {
  const dumpPath = process.argv[2];
  if (!dumpPath) {
    console.error('Usage: ts-node scripts/backfill-category-tag-taxonomy.ts <path-to-pre-migration-dump.json>');
    process.exit(1);
  }

  const posts: LegacyPost[] = JSON.parse(readFileSync(dumpPath, 'utf-8'));
  const categoryIdByName = new Map<string, string>();
  const tagIdByName = new Map<string, string>();

  for (const post of posts) {
    const categoryNames = splitList(post.categories);
    const tagNames = splitList(post.tags);

    const categoryIds: string[] = [];
    for (const name of categoryNames) {
      let id = categoryIdByName.get(name);
      if (!id) {
        const category = await prisma.category.upsert({
          where: { slug: slugify(name) },
          update: {},
          create: { name, slug: slugify(name) },
        });
        id = category.id;
        categoryIdByName.set(name, id);
      }
      categoryIds.push(id);
    }

    const tagIds: string[] = [];
    for (const name of tagNames) {
      let id = tagIdByName.get(name);
      if (!id) {
        const tag = await prisma.tag.upsert({
          where: { slug: slugify(name) },
          update: {},
          create: { name, slug: slugify(name) },
        });
        id = tag.id;
        tagIdByName.set(name, id);
      }
      tagIds.push(id);
    }

    if (categoryIds.length === 0 && tagIds.length === 0) continue;

    await prisma.post.update({
      where: { id: post.id },
      data: {
        categories: { connect: categoryIds.map((id) => ({ id })) },
        tags: { connect: tagIds.map((id) => ({ id })) },
      },
    });
    console.log(
      `Linked post "${post.slug}" -> categories [${categoryNames.join(', ')}], tags [${tagNames.join(', ')}]`,
    );
  }

  console.log('Backfill complete.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
