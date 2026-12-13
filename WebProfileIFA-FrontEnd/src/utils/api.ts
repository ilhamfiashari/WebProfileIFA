import { getLocale } from "@/i18n/server";
import { type AboutOverrides, EMPTY_ABOUT_OVERRIDES } from "@/lib/about-content";
import type { BimbinganMode, SeatMode } from "@/lib/bimbingan-mode";
import { fetchTranslations, localizeRecords } from "@/lib/content-i18n";
import type { PublicCalendarEvent } from "@/lib/google-calendar";
import { type PageThemes, sanitizePageThemes } from "@/lib/page-themes";
import { serviceFetch } from "@/lib/serviceFetch";
import { unstable_rethrow } from "next/navigation";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type ApiPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tags: { name: string; slug: string }[];
  categories: { id?: string; name: string; slug: string }[];
  seoTitle: string | null;
  metaDescription: string | null;
  publishedAt: string | null;
  createdAt: string;
  likeCount?: number;
  viewCount?: number;
  likedByMe?: boolean;
  bookmarkCount?: number;
  bookmarkedByMe?: boolean;
  subscribedByMe?: boolean;
  commentsEnabled?: boolean;
  references?: PostReference[];
  related?: RelatedPost[];
};

export type PostReference = { title: string; authors?: string; year?: string; url?: string };
export type RelatedPost = {
  slug: string;
  title: string;
  summary: string;
  image: string | null;
  publishedAt: string | null;
  readingTime?: number;
};

export type UserPostInteractions = {
  bookmarkedSlugs: string[];
  likedSlugs: string[];
  subscribed: boolean;
};

export type ApiComment = {
  id: string;
  authorName: string | null;
  authorPicture: string | null;
  content: string;
  createdAt: string;
  // Only populated on top-level comments — nesting never goes past one
  // level, so an item inside `replies` never has its own `replies`.
  replies?: ApiComment[];
};

type ApiProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  publishedAt: string | null;
  createdAt: string;
};

export type Entry = {
  slug: string;
  content: string;
  metadata: {
    postId?: string;
    title: string;
    subtitle?: string;
    publishedAt: string;
    summary: string;
    image?: string;
    images: string[];
    tags?: string[];
    categories?: string[];
    seoTitle?: string;
    metaDescription?: string;
    team: { name: string; role: string; avatar: string; linkedIn: string }[];
    link?: string;
    category?: string;
    likeCount?: number;
    viewCount?: number;
    likedByMe?: boolean;
    bookmarkCount?: number;
    bookmarkedByMe?: boolean;
    subscribedByMe?: boolean;
    commentsEnabled?: boolean;
    references?: PostReference[];
    related?: RelatedPost[];
  };
};

type ApiEducation = {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string | null;
  description: string | null;
};

type ApiSkill = {
  id: string;
  name: string;
  description: string;
  details: string;
  rating: number;
  icon: string;
};

type ApiExperience = {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  description: string;
  achievements: string;
  skills: string;
  companyUrl: string | null;
  logo: string | null;
};

type ApiCourse = {
  id: string;
  name: string;
  institution: string | null;
  description: string | null;
  image: string | null;
  classification?: "Wajib" | "Pilihan" | null;
  materialCount?: number;
  hasMaterials?: boolean;
};

export type CourseMaterialFileEntry = {
  id: string;
  originalName: string | null;
  order: number;
};

export type CourseMaterialEntry = {
  id: string;
  courseId: string;
  meetingNumber: number;
  phase: string | null;
  title: string;
  overview: string;
  objectives: string;
  topics: string;
  activity: string;
  deliverable: string;
  assessment: string;
  readingScope: string | null;
  references: string;
  files: CourseMaterialFileEntry[];
  releaseAt: string | null;
  accessCodeEnabled: boolean;
};

type ApiCertification = {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string | null;
  image: string | null;
};

type ApiScheduleEvent = {
  id: string;
  activityId: string;
  title: string;
  category: string;
  className: string | null;
  location: string | null;
  start: string;
  end: string;
  allDay: false;
  quota: number | null;
  bookedCount: number;
  asyncQuota: number | null;
  bookedCountLuring: number;
  bookedCountAsync: number;
  bimbinganMode: string | null;
  fillDeadlineHours?: number;
  fillReminderHours?: number | null;
  sessionReminderHours?: number[];
};

export type EducationEntry = ApiEducation;
export type SkillEntry = ApiSkill;
export type CourseEntry = Omit<ApiCourse, "classification"> & {
  classification: "Wajib" | "Pilihan";
};
export type CertificationEntry = ApiCertification;

export type ExperienceEntry = {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | "Present";
  description: string[];
  achievements: string[];
  skills: string[];
  companyUrl?: string;
  logo?: string;
};

async function apiFetch<T>(path: string, viewerEmail?: string): Promise<T | null> {
  try {
    // A verified visitor is vouched for with a signed token; anonymous reads
    // send nothing.
    const res = viewerEmail
      ? await serviceFetch(viewerEmail, `${API_URL}${path}`, { cache: "no-store" })
      : await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Failed to fetch ${API_URL}${path}:`, error);
    return null;
  }
}

function toPostEntry(post: ApiPost): Entry {
  return {
    slug: post.slug,
    content: post.content,
    metadata: {
      postId: post.id,
      title: post.title,
      publishedAt: post.publishedAt || post.createdAt,
      summary: post.summary,
      image: post.image || "",
      images: post.image ? [post.image] : [],
      tags: post.tags.map((t) => t.name),
      categories: post.categories.map((c) => c.name),
      seoTitle: post.seoTitle || "",
      metaDescription: post.metaDescription || "",
      team: [],
      likeCount: post.likeCount ?? 0,
      viewCount: post.viewCount ?? 0,
      likedByMe: post.likedByMe ?? false,
      bookmarkCount: post.bookmarkCount ?? 0,
      bookmarkedByMe: post.bookmarkedByMe ?? false,
      subscribedByMe: post.subscribedByMe ?? false,
      commentsEnabled: post.commentsEnabled ?? true,
      references: post.references ?? [],
      related: post.related ?? [],
    },
  };
}

function toProjectEntry(project: ApiProject): Entry {
  return {
    slug: project.slug,
    content: project.content,
    metadata: {
      title: project.title,
      publishedAt: project.publishedAt || project.createdAt,
      summary: project.summary,
      image: project.image || "",
      images: project.image ? [project.image] : [],
      team: [],
      link: project.link || "",
      category: project.category || "",
    },
  };
}

/** Applies the visitor's language to posts: their own translated text, and the
 * translated names of their categories. */
async function localizePosts(posts: ApiPost[]): Promise<ApiPost[]> {
  const locale = await getLocale();
  const translated = await localizeRecords("post", posts, locale);
  if (!translated.some((post) => post.categories.some((category) => category.id)))
    return translated;
  const names = await fetchTranslations("category", locale);
  return translated.map((post) => ({
    ...post,
    categories: post.categories.map((category) => ({
      ...category,
      name: (category.id && names[category.id]?.name) || category.name,
    })),
  }));
}

export async function getBlogPosts(): Promise<Entry[]> {
  const data = await apiFetch<ApiPost[]>("/posts");
  return (await localizePosts(data || [])).map(toPostEntry);
}

export async function getBlogPost(slug: string, viewerEmail?: string): Promise<Entry | null> {
  const query = viewerEmail ? `?viewerEmail=${encodeURIComponent(viewerEmail)}` : "";
  const data = await apiFetch<ApiPost>(`/posts/${encodeURIComponent(slug)}${query}`, viewerEmail);
  if (!data) return null;
  const [post] = await localizePosts([data]);
  return toPostEntry(post);
}

export async function getMyPostInteractions(viewerEmail: string): Promise<UserPostInteractions> {
  const data = await apiFetch<UserPostInteractions>("/posts/me/interactions", viewerEmail);
  return data ?? { bookmarkedSlugs: [], likedSlugs: [], subscribed: false };
}

export async function getPostComments(postId: string): Promise<ApiComment[]> {
  const data = await apiFetch<ApiComment[]>(`/comments?postId=${encodeURIComponent(postId)}`);
  return data || [];
}

export async function getWorkProjects(): Promise<Entry[]> {
  const data = await apiFetch<ApiProject[]>("/projects");
  return (await localizeRecords("project", data || [], await getLocale())).map(toProjectEntry);
}

export async function getWorkProject(slug: string): Promise<Entry | null> {
  const data = await apiFetch<ApiProject>(`/projects/${encodeURIComponent(slug)}`);
  if (!data) return null;
  const [project] = await localizeRecords("project", [data], await getLocale());
  return toProjectEntry(project);
}

function toExperienceEntry(item: ApiExperience): ExperienceEntry {
  return {
    id: item.id,
    position: item.position,
    company: item.company,
    location: item.location,
    startDate: item.startDate,
    endDate: item.endDate || "Present",
    description: item.description.split("\n").filter(Boolean),
    achievements: item.achievements.split("\n").filter(Boolean),
    skills: item.skills.split("\n").filter(Boolean),
    companyUrl: item.companyUrl || undefined,
    logo: item.logo || undefined,
  };
}

export async function getEducation(): Promise<EducationEntry[]> {
  const data = await apiFetch<ApiEducation[]>("/education");
  return localizeRecords("education", data || [], await getLocale());
}

export async function getSkills(): Promise<SkillEntry[] | null> {
  const data = await apiFetch<ApiSkill[]>("/skills");
  return data === null ? null : localizeRecords("skill", data, await getLocale());
}

export async function getExperiences(): Promise<ExperienceEntry[]> {
  const data = await apiFetch<ApiExperience[]>("/experience");
  return (await localizeRecords("experience", data || [], await getLocale())).map(
    toExperienceEntry,
  );
}

export async function getExperienceById(id: string): Promise<ExperienceEntry | null> {
  const data = await apiFetch<ApiExperience>(`/experience/${encodeURIComponent(id)}`);
  if (!data) return null;
  const [item] = await localizeRecords("experience", [data], await getLocale());
  return toExperienceEntry(item);
}

export async function getCourses(): Promise<CourseEntry[]> {
  const data = await apiFetch<ApiCourse[]>("/courses");
  const seen = new Set<string>();
  const requiredCourseNames = new Set([
    "algoritma dan pemrograman",
    "jaringan komputer",
    "keamanan dalam perangkat lunak",
    "keamanan siber",
    "kriptografi",
    "sistem operasi",
    "pengantar komputer dan software 1",
    "pengantar komputer dan software 2",
    "dasar teknologi digital",
    "pengenalan komputasi",
    "pengenalan prodi teknik informatika",
  ]);

  const courses = (data || [])
    .filter((course) => {
      const normalizedName = course.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
      if (seen.has(normalizedName)) return false;
      seen.add(normalizedName);
      return true;
    })
    .map((course) => {
      const normalizedName = course.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
      return {
        ...course,
        classification:
          course.classification || (requiredCourseNames.has(normalizedName) ? "Wajib" : "Pilihan"),
      };
    });
  return localizeRecords("course", courses, await getLocale());
}

export async function getCourseMaterials(courseId: string): Promise<CourseMaterialEntry[] | null> {
  const data = await apiFetch<CourseMaterialEntry[]>(
    `/course-materials/course/${encodeURIComponent(courseId)}`,
  );
  return data ? localizeRecords("courseMaterial", data, await getLocale()) : null;
}

export async function getCertifications(): Promise<CertificationEntry[]> {
  const data = await apiFetch<ApiCertification[]>("/certifications");
  return localizeRecords("certification", data || [], await getLocale());
}

function monthBoundary(year: number, month: number) {
  const value = new Date(Date.UTC(year, month - 1, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export type ScheduleEventsResult = {
  events: PublicCalendarEvent[];
  // apiFetch returns null both when the backend call fails and when it
  // succeeds with no matching events — distinguish those here so the
  // calendar page doesn't show "no activities" when the fetch actually
  // failed (e.g. a deploy restart mid-request).
  failed: boolean;
};

/** Which public nav sections are currently visible/reachable — keys match
 * routesConfig's `key` field and the backend's MENU_KEYS. Missing/failed
 * fetch defaults every key to visible so a backend hiccup never hides the
 * whole site. */
export async function getMenuVisibility(): Promise<Record<string, boolean>> {
  const data = await apiFetch<Record<string, boolean>>("/site-settings/menu-visibility");
  return data || {};
}

/** The main nav's left-to-right key order — set in Site Settings. [] when it can't be read,
 * which leaves the built-in order (About me first). */
export async function getMenuOrder(): Promise<string[]> {
  const data = await apiFetch<{ order: string[] }>("/site-settings/menu-order");
  return data?.order ?? [];
}

/** Which home / About themes are on, and which one opens first — set in Site Settings. */
export async function getPageThemes(): Promise<PageThemes> {
  const data = await apiFetch<Partial<PageThemes>>("/site-settings/page-themes");
  return sanitizePageThemes(data);
}

/** Course ids the admin chose to feature on the home page, in order ([] = not chosen). */
export async function getFeaturedCourseIds(): Promise<string[]> {
  const data = await apiFetch<{ ids: string[] }>("/site-settings/featured-courses");
  return data?.ids ?? [];
}

/** Which Shiki theme blog code blocks render with — set in Site Settings. */
export async function getCodeTheme(): Promise<string> {
  const data = await apiFetch<{ theme: string }>("/site-settings/code-theme");
  return data?.theme || "github-dark";
}

/** Whether comments are enabled site-wide — set in Site Settings. A post's
 * own commentsEnabled flag is checked separately and must also be on. */
export async function getCommentsEnabledSetting(): Promise<boolean> {
  const data = await apiFetch<{ enabled: boolean }>("/site-settings/comments-enabled");
  return data?.enabled ?? true;
}

/** Whether the public accessibility menu is shown — set in Site Settings.
 * Defaults to on when the setting (or the backend) can't be read. */
export async function getAccessibilityEnabledSetting(): Promise<boolean> {
  const data = await apiFetch<{ enabled: boolean }>("/site-settings/accessibility-enabled");
  return data?.enabled ?? true;
}

export type BlogNewsletterSettings = {
  enabled: boolean;
  sendWelcomeEmail: boolean;
  autoNotifyOnPublish: boolean;
  showOnBlogList: boolean;
  showOnArticlePage: boolean;
};

const DEFAULT_BLOG_NEWSLETTER_SETTINGS: BlogNewsletterSettings = {
  enabled: true,
  sendWelcomeEmail: true,
  autoNotifyOnPublish: false,
  showOnBlogList: true,
  showOnArticlePage: true,
};

export async function getBlogNewsletterSettings(): Promise<BlogNewsletterSettings> {
  const data = await apiFetch<BlogNewsletterSettings>("/site-settings/blog-newsletter");
  return data ? { ...DEFAULT_BLOG_NEWSLETTER_SETTINGS, ...data } : DEFAULT_BLOG_NEWSLETTER_SETTINGS;
}

export type CookieConsentSettings = {
  enabled: boolean;
  privacyUrl: string;
  impressumUrl: string;
};

const DEFAULT_COOKIE_CONSENT_SETTINGS: CookieConsentSettings = {
  enabled: true,
  privacyUrl: "/privacy",
  impressumUrl: "/impressum",
};

export async function getCookieConsentSettings(): Promise<CookieConsentSettings> {
  const data = await apiFetch<CookieConsentSettings>("/site-settings/cookie-consent");
  return data ? { ...DEFAULT_COOKIE_CONSENT_SETTINGS, ...data } : DEFAULT_COOKIE_CONSENT_SETTINGS;
}

export type GeneralSiteSettings = {
  siteTitle: string;
  tagline: string;
  logoUrl: string | null;
};

const DEFAULT_GENERAL_SITE_SETTINGS: GeneralSiteSettings = {
  siteTitle: "Ilham F. Ashari",
  tagline: "",
  logoUrl: null,
};

/** Site title, tagline, and logo — set in Site Settings, falling back to the
 * built-in identity/logo asset if the backend can't be reached. */
export async function getGeneralSiteSettings(): Promise<GeneralSiteSettings> {
  const data = await apiFetch<GeneralSiteSettings>("/site-settings/general");
  return data || DEFAULT_GENERAL_SITE_SETTINGS;
}

export type SocialPlatform =
  | "github"
  | "threads"
  | "linkedin"
  | "instagram"
  | "email"
  | "x"
  | "youtube"
  | "scholar"
  | "sinta"
  | "orcid"
  | "tiktok"
  | "website";

export type SocialLinkEntry = {
  platform: SocialPlatform;
  label: string;
  username: string;
  url: string;
  enabled: boolean;
};

export const DEFAULT_SOCIAL_LINKS: SocialLinkEntry[] = [
  {
    platform: "github",
    label: "GitHub",
    username: "@ilhamfiashari",
    url: "https://github.com/ilhamfiashari",
    enabled: true,
  },
  {
    platform: "linkedin",
    label: "LinkedIn",
    username: "Ilham Firman Ashari",
    url: "https://www.linkedin.com/in/ilham-firman-ashari-7057761ab/",
    enabled: true,
  },
  {
    platform: "instagram",
    label: "Instagram",
    username: "@ilhamfirmanashari",
    url: "https://www.instagram.com/ilhamfirmanashari",
    enabled: true,
  },
  {
    platform: "threads",
    label: "Threads",
    username: "@ilhamfirmanashari",
    url: "https://www.threads.net/@ilhamfirmanashari",
    enabled: true,
  },
  {
    platform: "email",
    label: "Email",
    username: "firman.ashari@if.itera.ac.id",
    url: "mailto:firman.ashari@if.itera.ac.id",
    enabled: true,
  },
];

export async function getSocialLinks(): Promise<SocialLinkEntry[]> {
  const data = await apiFetch<{ links?: SocialLinkEntry[] }>("/site-settings/social-links");
  if (!data || !Array.isArray(data.links)) return DEFAULT_SOCIAL_LINKS;
  return data.links;
}

/** The About page's admin-edited copy per language; empty means "use the built-in text". */
export async function getAboutPageOverrides(): Promise<AboutOverrides> {
  const data = await apiFetch<AboutOverrides>("/site-settings/about-page");
  return data ?? EMPTY_ABOUT_OVERRIDES;
}

export type StaticPageSeoOverride = {
  pageKey: string;
  title: string | null;
  description: string | null;
};

/** Admin-set title/description overrides for the static marketing pages —
 * keyed by pagesConfig's page key. Missing entries just mean "no override". */
export async function getStaticPageSeoOverrides(): Promise<Record<string, StaticPageSeoOverride>> {
  const data = await apiFetch<StaticPageSeoOverride[]>("/site-settings/static-pages");
  return Object.fromEntries((data || []).map((row) => [row.pageKey, row]));
}

export async function getScheduleEvents(
  year: number,
  month: number,
): Promise<ScheduleEventsResult> {
  const from = monthBoundary(year, month);
  const to = monthBoundary(year, month + 1);
  const data = await apiFetch<ApiScheduleEvent[]>(
    `/schedule-activities?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
  return {
    events: (data || []).map((event) => ({
      id: event.id,
      activityId: event.activityId,
      title: event.title,
      category: event.category,
      className: event.className || undefined,
      location: event.location || undefined,
      quota: event.quota,
      bookedCount: event.bookedCount,
      asyncQuota: event.asyncQuota ?? null,
      bookedCountLuring: event.bookedCountLuring ?? 0,
      bookedCountAsync: event.bookedCountAsync ?? 0,
      bimbinganMode: event.bimbinganMode,
      fillDeadlineHours: event.fillDeadlineHours,
      fillReminderHours: event.fillReminderHours,
      sessionReminderHours: event.sessionReminderHours,
      start: event.start,
      end: event.end,
      allDay: event.allDay,
    })),
    failed: data === null,
  };
}

export type BimbinganBlock = {
  kind: "temporary" | "permanent";
  since: string;
  until: string | null;
};

export type MyThesisProfile = {
  /** Set while the student may not book new sessions (see the Jadwal page). */
  bimbinganBlock?: BimbinganBlock | null;
  nim: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  thesisTitle: string | null;
  scheme: string | null;
  status: string;
  proposalSeminarDone: boolean;
  proposalSeminarDate: string | null;
  finalExamDone: boolean;
  finalExamDate: string | null;
  percent: number;
  phase: string | null;
  stageLabel: string;
  hasSeenAnnouncement: boolean;
  hasSignature: boolean;
  locale?: string;
};

export type MyThesisProgress = {
  id: string;
  date: string;
  notes: string | null;
  driveLink: string | null;
  fileName: string | null;
  dosenNotes: string | null;
  status: string;
  category: string | null;
  /** Set on an entry created in a dosen-granted late-fill window: the deadline to complete it. */
  lateFillUntil?: string | null;
  /** Set when the dosen reopened the entry for editing ("Buka edit 24 jam"): editable until then. */
  reopenedUntil?: string | null;
  /** Set when the dosen cancelled the session this entry belongs to: it no longer counts. */
  cancelledAt?: string | null;
};

export type MyThesisLogbook = {
  id: string;
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  submissionNote: string | null;
  reviewNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
  sessionCount: number;
};

export type MyThesisLogbookSummary = {
  minimumSessions: number;
  /** Minimum length of each session's notes (the card's "Kegiatan"). */
  minimumNoteLength: number;
  progressCount: number;
  canSubmit: boolean;
  /** Why submitting is blocked right now, in the order to fix them. */
  blockers: string[];
  logbooks: MyThesisLogbook[];
};

export type MyThesisDocument = {
  id: string;
  category: string;
  title: string | null;
  driveLink: string;
  status: string;
  dosenNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  thesisProgressId: string | null;
};

export type MyBooking = {
  bookingId: string;
  activityId: string;
  date: string;
  title: string;
  startTime: string;
  endTime: string;
  location: string | null;
  className: string | null;
  noShowAt: string | null;
  /** Set when the dosen cancelled this session (as opposed to the automatic no-riwayat cancel). */
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  /** End of the dosen's one-time 24h late-fill for this auto-cancelled booking, if granted. */
  lateFillUntil?: string | null;
  /** True for a one-off session the dosen recorded by hand ("Bimbingan manual"). */
  isManual?: boolean;
  /** Seats the dosen added by hand: the riwayat can be filled until then (24h after the session ends, or after the add for a session that had already ended). */
  fillUntil?: string | null;
  /** 0 when the booking holds no seat (cancelled, no-show, dosen-added): show "-". */
  order: number;
  /** Quota of this booking's own mode (Sync Luring quota for hybrid luring seats). */
  quota: number | null;
  bimbinganMode: BimbinganMode | null;
  /** Non-null only for bookings on hybrid sessions. */
  seatMode: SeatMode | null;
  /** Async quota of a hybrid session. */
  asyncQuota: number | null;
  fillDeadlineHours?: number;
  fillReminderHours?: number | null;
  /** ISO instant until which the student may switch seat mode; null when not switchable. */
  switchableUntil: string | null;
  /** Capstone-only: teammates who accepted this student's own invite onto this sitting. */
  teammates: { name: string; nim: string }[];
  /** Capstone-only: set when this booking itself came from accepting someone else's invite. */
  invitedByName: string | null;
};

export async function getMyThesisProfile(
  email: string,
): Promise<{ profile: MyThesisProfile | null; error: string | null; finished?: boolean }> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me?email=${encodeURIComponent(email)}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return { profile: null, error: data?.message || "Gagal memuat profil bimbingan." };
    }
    const profile = (await res.json()) as MyThesisProfile;
    // The dosen closed this student's bimbingan. Everything that asks "is this
    // a supervised student?" (dashboard link, calendar, material access) must
    // now answer no, so a finished student is reported as having no profile;
    // only the dashboard layout looks at `finished` to explain why.
    if (profile.status === "Selesai") {
      return { profile: null, error: null, finished: true };
    }
    return { profile, error: null };
  } catch (error) {
    console.error("Failed to fetch thesis profile:", error);
    return { profile: null, error: "Tidak bisa terhubung ke server." };
  }
}

export type PerwalianAccess = {
  registered: boolean;
  pending: boolean;
  nim: string;
  student: {
    id: string;
    nim: string;
    email: string;
    angkatan: number;
    sks: number | null;
  } | null;
};

/** Returns the signed-in student's Perwalian access state. Unregistered
 * accounts need an ITERA/IF campus address; an explicitly approved account
 * may use its registered personal address. */
export async function getPerwalianAccess(
  email: string,
): Promise<{ access: PerwalianAccess | null; error: string | null }> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/perwalian/me?email=${encodeURIComponent(email)}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return { access: null, error: data?.message || "Gagal memeriksa akses perwalian." };
    }
    return { access: (await res.json()) as PerwalianAccess, error: null };
  } catch (error) {
    console.error("Failed to fetch perwalian access:", error);
    return { access: null, error: "Tidak bisa terhubung ke server." };
  }
}

export type MyPerwalianIssue = {
  id: string;
  category: string;
  priority: "low" | "medium" | "high";
  title: string;
  description: string;
  attachmentName: string | null;
  attachmentExt: string | null;
  status: "Baru" | "Diproses" | "Selesai";
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export async function getMyPerwalianIssues(email: string): Promise<MyPerwalianIssue[]> {
  try {
    const res = await serviceFetch(email, `${API_URL}/perwalian/issues/me`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as MyPerwalianIssue[];
  } catch (error) {
    console.error("Failed to fetch perwalian issues:", error);
    return [];
  }
}

/**
 * The student's counted bimbingan sessions. An entry whose session the dosen
 * cancelled stays on file but is a no-show for progress purposes, so it is
 * dropped here once for every page (counts, charts, logbook, calendar).
 */
export async function getMyThesisProgress(email: string): Promise<MyThesisProgress[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/progress?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const entries = (await res.json()) as MyThesisProgress[];
    return entries.filter((entry) => !entry.cancelledAt);
  } catch (error) {
    console.error("Failed to fetch thesis progress:", error);
    return [];
  }
}

export async function getMyThesisLogbooks(email: string): Promise<MyThesisLogbookSummary | null> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/logbooks?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as MyThesisLogbookSummary;
  } catch (error) {
    console.error("Failed to fetch thesis logbooks:", error);
    return null;
  }
}

export type ThesisApprovalLetterType = "proposal" | "sidang";

export type MyThesisApprovalLetter = {
  id: string;
  type: ThesisApprovalLetterType;
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  submissionNote: string | null;
  reviewNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
};

export type MyThesisApprovalLettersSummary = {
  eligibility: Record<ThesisApprovalLetterType, { canIssue: boolean; blockers: string[] }>;
  letters: MyThesisApprovalLetter[];
};

export async function getMyThesisApprovalLetters(
  email: string,
): Promise<MyThesisApprovalLettersSummary | null> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/approval-letters?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as MyThesisApprovalLettersSummary;
  } catch (error) {
    console.error("Failed to fetch thesis approval letters:", error);
    return null;
  }
}

export type MyRevisionRequest = {
  id: string;
  thesisProgressId: string;
  proposedNotes: string | null;
  proposedDriveLink: string | null;
  reason: string;
  status: "Menunggu" | "Disetujui" | "Ditolak" | "Dibatalkan";
  dosenNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

/** This student's revision requests, newest first. */
export async function getMyRevisions(email: string): Promise<MyRevisionRequest[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/revisions?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyRevisionRequest[];
  } catch (error) {
    console.error("Failed to fetch revision requests:", error);
    return [];
  }
}

export type MyAnnouncement = {
  id: string;
  title: string;
  body: string;
  urgent: boolean;
  createdAt: string;
};

/** The supervisor's announcements addressed to this student, newest first. */
export async function getMyAnnouncements(email: string): Promise<MyAnnouncement[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/announcements?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyAnnouncement[];
  } catch (error) {
    console.error("Failed to fetch announcements:", error);
    return [];
  }
}

export async function getMyDocuments(email: string): Promise<MyThesisDocument[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/thesis-students/me/documents?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyThesisDocument[];
  } catch (error) {
    console.error("Failed to fetch thesis documents:", error);
    return [];
  }
}

export type MyPlagiarismCheck = {
  id: string;
  driveFolderLink: string;
  examDate: string;
  bapDocumentName: string;
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  similarityPercent: number | null;
  dosenNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export async function getMyPlagiarismCheck(email: string): Promise<MyPlagiarismCheck | null> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/plagiarism-checks/me?email=${encodeURIComponent(email)}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as MyPlagiarismCheck | null;
  } catch (error) {
    console.error("Failed to fetch plagiarism check:", error);
    return null;
  }
}

export async function getMyPlagiarismCheckHistory(email: string): Promise<MyPlagiarismCheck[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/plagiarism-checks/me/history?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyPlagiarismCheck[];
  } catch (error) {
    console.error("Failed to fetch plagiarism check history:", error);
    return [];
  }
}

export type MyFeedbackReport = {
  id: string;
  type: string;
  message: string;
  screenshotName: string | null;
  status: string;
  createdAt: string;
};

export async function getMyFeedbackReports(email: string): Promise<MyFeedbackReport[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/feedback-reports/me?email=${encodeURIComponent(email)}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyFeedbackReport[];
  } catch (error) {
    console.error("Failed to fetch feedback reports:", error);
    return [];
  }
}

export async function getMyBookings(email: string): Promise<MyBooking[]> {
  try {
    const res = await serviceFetch(
      email,
      `${API_URL}/schedule-activities/self-bookings?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    return (await res.json()) as MyBooking[];
  } catch (error) {
    console.error("Failed to fetch my bookings:", error);
    return [];
  }
}

export type BookingInviteDetails = {
  status: "Pending" | "Accepted" | "Declined";
  inviterName: string;
  invitedName: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string | null;
  bimbinganMode: BimbinganMode | null;
  /** The mode the invited teammate will get (hybrid sessions only). */
  seatMode: SeatMode | null;
};

/** Public, token-authenticated — no site-user session involved (the token
 * itself is the secret), so this is a plain unauthenticated fetch, unlike
 * every other function in this file. */
export async function getBookingInvite(
  token: string,
): Promise<{ invite: BookingInviteDetails | null; error: string | null }> {
  try {
    const res = await fetch(
      `${API_URL}/schedule-activities/booking-invites/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return {
        invite: null,
        error: data?.message || "Undangan tidak ditemukan atau sudah kedaluwarsa.",
      };
    }
    return { invite: (await res.json()) as BookingInviteDetails, error: null };
  } catch (error) {
    console.error("Failed to fetch booking invite:", error);
    return { invite: null, error: "Tidak bisa terhubung ke server." };
  }
}
