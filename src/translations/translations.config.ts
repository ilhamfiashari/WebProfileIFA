/**
 * Which CMS records can carry an English version, and which of their fields.
 * `model` is the Prisma delegate that owns the original (used to check the
 * record exists and, for `published`, to keep unpublished drafts out of the
 * public listing). Static pages have no model: their id is the page key.
 */
export type TranslatableEntity = {
  model?:
    | 'post'
    | 'project'
    | 'education'
    | 'skill'
    | 'experience'
    | 'course'
    | 'courseMaterial'
    | 'certification'
    | 'category';
  hasPublished: boolean;
  fields: readonly string[];
};

export const TRANSLATABLE: Record<string, TranslatableEntity> = {
  post: {
    model: 'post',
    hasPublished: true,
    fields: ['title', 'summary', 'content', 'seoTitle', 'metaDescription'],
  },
  project: {
    model: 'project',
    hasPublished: true,
    fields: [
      'title',
      'summary',
      'content',
      'category',
      'seoTitle',
      'metaDescription',
    ],
  },
  education: {
    model: 'education',
    hasPublished: true,
    fields: ['degree', 'field', 'location', 'description'],
  },
  skill: {
    model: 'skill',
    hasPublished: true,
    fields: ['name', 'description', 'details'],
  },
  experience: {
    model: 'experience',
    hasPublished: true,
    fields: ['position', 'location', 'description', 'achievements'],
  },
  course: {
    model: 'course',
    hasPublished: true,
    fields: ['name', 'description'],
  },
  courseMaterial: {
    model: 'courseMaterial',
    hasPublished: true,
    fields: [
      'phase',
      'title',
      'overview',
      'objectives',
      'topics',
      'activity',
      'deliverable',
      'assessment',
      'readingScope',
      'references',
    ],
  },
  certification: {
    model: 'certification',
    hasPublished: true,
    fields: ['name', 'issuer'],
  },
  category: {
    model: 'category',
    hasPublished: false,
    fields: ['name', 'description'],
  },
  seo: {
    hasPublished: false,
    fields: ['title', 'description'],
  },
};

export const TRANSLATION_LOCALES = ['en', 'id'] as const;
export const MAX_FIELD_LENGTH = 200_000;
