export const ACTIVITY_CATEGORIES = [
  'auth',
  'content',
  'academic',
  'settings',
  'security',
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

/** Categories that count as "data changes" on the summary card. */
export const DATA_CHANGE_CATEGORIES: ActivityCategory[] = [
  'content',
  'academic',
  'settings',
];

export type ActivityDescriptor = {
  category: ActivityCategory;
  action: string;
  targetType: string | null;
  targetId: string | null;
  success: boolean;
};

/** Security events the admin-security module already knows about. */
const SECURITY_EVENTS: Record<
  string,
  { category: ActivityCategory; success: boolean }
> = {
  login_success: { category: 'auth', success: true },
  login_failed: { category: 'auth', success: false },
  mfa_failed: { category: 'security', success: false },
  step_up_failed: { category: 'security', success: false },
  recovery_code_used: { category: 'security', success: true },
  recovery_codes_generated: { category: 'security', success: true },
  passphrase_set: { category: 'security', success: true },
  passphrase_changed: { category: 'security', success: true },
  passphrase_reset: { category: 'security', success: true },
  password_changed: { category: 'security', success: true },
  password_reset: { category: 'security', success: true },
  mfa_method_changed: { category: 'security', success: true },
  passkey_added: { category: 'security', success: true },
  passkey_removed: { category: 'security', success: true },
  session_revoked: { category: 'security', success: true },
  sessions_revoked: { category: 'security', success: true },
  security_alerts_disabled: { category: 'security', success: true },
};

export function describeSecurityEvent(type: string): ActivityDescriptor {
  const known = SECURITY_EVENTS[type] ?? {
    category: 'security' as const,
    success: true,
  };
  return {
    category: known.category,
    action: `auth.${type}`.replace(/^auth\.(?!login)/, 'security.'),
    targetType: null,
    targetId: null,
    success: known.success,
  };
}

/** First URL segment -> the kind of record being changed. */
const ENTITY_BY_SEGMENT: Record<
  string,
  { entity: string; category: ActivityCategory }
> = {
  posts: { entity: 'post', category: 'content' },
  projects: { entity: 'project', category: 'content' },
  education: { entity: 'education', category: 'content' },
  skills: { entity: 'skill', category: 'content' },
  experience: { entity: 'experience', category: 'content' },
  certifications: { entity: 'certification', category: 'content' },
  comments: { entity: 'comment', category: 'content' },
  categories: { entity: 'category', category: 'content' },
  tags: { entity: 'tag', category: 'content' },
  uploads: { entity: 'media', category: 'content' },
  media: { entity: 'media', category: 'content' },
  translations: { entity: 'translation', category: 'content' },
  contact: { entity: 'message', category: 'content' },
  'site-users': { entity: 'siteUser', category: 'content' },
  subscribers: { entity: 'subscriber', category: 'content' },
  courses: { entity: 'course', category: 'academic' },
  'course-materials': { entity: 'courseMaterial', category: 'academic' },
  'schedule-activities': { entity: 'schedule', category: 'academic' },
  'thesis-students': { entity: 'thesisStudent', category: 'academic' },
  'plagiarism-checks': { entity: 'plagiarismCheck', category: 'academic' },
  'feedback-reports': { entity: 'feedbackReport', category: 'academic' },
  announcements: { entity: 'announcement', category: 'academic' },
  perwalian: { entity: 'perwalian', category: 'academic' },
  'site-settings': { entity: 'settings', category: 'settings' },
  seo: { entity: 'seo', category: 'settings' },
  roles: { entity: 'role', category: 'settings' },
  'upload-rules': { entity: 'uploadRule', category: 'settings' },
  backups: { entity: 'backup', category: 'settings' },
};

/** A path word that names *what happened* rather than *which record*. */
const VERB_WORDS: Record<string, string> = {
  approve: 'approved',
  reject: 'rejected',
  decide: 'decided',
  review: 'reviewed',
  complete: 'completed',
  reopen: 'reopened',
  retry: 'retried',
  import: 'imported',
  'late-fill': 'lateFillGranted',
  // The dosen undoing a cancellation they made by mistake.
  restore: 'restored',
  // The dosen lifting a student's bimbingan booking block.
  'bimbingan-unblock': 'bimbinganUnblocked',
  // The dosen reopening a riwayat entry for 24 hours ("Buka edit 24 jam").
  'reopen-edit': 'editReopened',
  // The dosen recording a one-off bimbingan by hand.
  'manual-sessions': 'manualSessionCreated',
  'mfa-reset': 'mfaReset',
  // A student moving their own hybrid booking between Sync Luring and Async.
  'seat-mode': 'seatModeSwitched',
};

const METHOD_VERB: Record<string, string> = {
  POST: 'created',
  PUT: 'updated',
  PATCH: 'updated',
  DELETE: 'deleted',
};

const MAX_TARGET_LENGTH = 100;

/**
 * Turns "DELETE /api/comments/abc" into { comment.deleted, target abc }.
 * Returns null for anything that isn't a change worth listing (reads, the
 * account's own security endpoints — recorded separately — and unknown paths).
 */
export function describeAdminRequest(
  method: string,
  url: string,
): ActivityDescriptor | null {
  const verb = METHOD_VERB[method.toUpperCase()];
  if (!verb) return null;

  const path = url.split('?')[0].replace(/^\/+/, '');
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === 'api') segments.shift();
  const mapped = ENTITY_BY_SEGMENT[segments[0] ?? ''];
  if (!mapped) return null;

  const rest = segments.slice(1).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
  const namedVerb = [...rest].reverse().find((word) => word in VERB_WORDS);
  // The most specific part of the path: the id or slug of the record.
  const target = [...rest]
    .reverse()
    .find((word) => !(word in VERB_WORDS) && word !== 'admin' && word !== 'me');

  return {
    category: mapped.category,
    action: `${mapped.entity}.${namedVerb ? VERB_WORDS[namedVerb] : verb}`,
    targetType: mapped.entity,
    targetId: target ? target.slice(0, MAX_TARGET_LENGTH) : null,
    success: true,
  };
}
