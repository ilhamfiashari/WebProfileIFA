import { type AboutOverrides, EMPTY_ABOUT_OVERRIDES } from "@/lib/about-content";
import type { BimbinganMode, SeatMode } from "@/lib/bimbingan-mode";
import "server-only";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type AdminPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tags: { id: string; name: string; slug: string }[];
  categories: { id: string; name: string; slug: string }[];
  seoTitle: string | null;
  metaDescription: string | null;
  published: boolean;
  publishedAt: string | null;
  scheduledAt: string | null;
  commentsEnabled: boolean;
  references?: { title: string; authors?: string; year?: string; url?: string }[];
  related?: { id: string; slug: string; title: string; image: string | null; published: boolean }[];
  revisionCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminEducation = {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string | null;
  description: string | null;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminSkill = {
  id: string;
  name: string;
  description: string;
  details: string;
  rating: number;
  icon: string;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminExperience = {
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
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminCourse = {
  id: string;
  name: string;
  institution: string | null;
  description: string | null;
  image: string | null;
  classification: "Wajib" | "Pilihan";
  order: number;
  published: boolean;
  materialCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminCourseMaterialFile = {
  id: string;
  materialId: string;
  originalName: string | null;
  externalUrl: string | null;
  order: number;
  createdAt: string;
};

export type AdminCourseMaterial = {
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
  files: AdminCourseMaterialFile[];
  releaseAt: string | null;
  published: boolean;
  accessCode: string | null;
  accessCodeEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminCertification = {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string | null;
  image: string | null;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminThesisStudent = {
  id: string;
  nim: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  thesisTitle: string | null;
  scheme: string | null;
  status: string;
  notes: string | null;
  order: number;
  proposalSeminarDone: boolean;
  proposalSeminarDate: string | null;
  finalExamDone: boolean;
  finalExamDate: string | null;
  announcementAckAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminScheduleActivity = {
  id: string;
  title: string;
  category: "Perkuliahan" | "Praktikum" | "Rapat" | "Bimbingan" | "Seminar TA" | "Lainnya";
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  className: string | null;
  location: string | null;
  startDate: string;
  recurrenceWeeks: number;
  order: number;
  published: boolean;
  quota: number | null;
  bimbinganMode: BimbinganMode | null;
  /** Async seats; only meaningful for hybrid sessions (quota = Sync Luring seats there). */
  asyncQuota: number | null;
  fillDeadlineHours?: number;
  fillReminderHours?: number | null;
  sessionReminderHours?: number[] | string | null;
  createdAt: string;
  updatedAt: string;
  exceptions?: { id: string; date: string }[];
};

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

export type VisitorAnalytics = {
  periodDays: number;
  summary: {
    totalVisits: number;
    uniqueVisitors: number;
    periodVisits: number;
    uniquePeriodVisitors: number;
    todayVisits: number;
    uniqueTodayVisitors: number;
  };
  daily: Array<{
    date: string;
    visits: number;
    uniqueVisitors: number;
  }>;
  topPages: Array<{
    path: string;
    visits: number;
  }>;
  recentVisits: Array<{
    id: string;
    ipAddress: string;
    countryCode: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    latitude: number | null;
    longitude: number | null;
    timezone: string | null;
    path: string;
    referrer: string | null;
    userAgent: string | null;
    visitedAt: string;
  }>;
};

export type SiteUser = {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  loginCount: number;
  firstLoginAt: string;
  lastLoginAt: string;
  lastLogoutAt: string | null;
  lastIp: string | null;
  lastCountryCode: string | null;
  lastCountry: string | null;
  lastRegion: string | null;
  lastCity: string | null;
  lastTimezone: string | null;
  role: "admin" | "dosen" | "mahasiswa" | "lainnya";
  /** Signed in within the last 30 days. */
  active: boolean;
};

export type SecurityOverview = {
  stats: Record<"total" | "admin" | "dosen" | "mahasiswa", { value: number; newThisMonth: number }>;
  sessions: {
    id: string;
    email: string;
    role: SiteUser["role"];
    ipAddress: string | null;
    browser: string | null;
    os: string | null;
    createdAt: string;
    lastSeenAt: string;
  }[];
  recentActivity: import("@/app/(admin)/admin-ifa/activity-logs/labels").ActivityItem[];
  loginAttempts: import("@/app/(admin)/admin-ifa/activity-logs/labels").ActivityItem[];
  policy: { adminSessionMs: number; maxAdminSessions: number; activityRetentionDays: number };
};

export type SiteUsersSummary = {
  totalUsers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
};

async function adminGet<T>(token: string, path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export function listAllPosts(token: string) {
  return adminGet<AdminPost[]>(token, "/posts/admin/all").then((r) => r ?? []);
}

export function getPostAny(token: string, slug: string) {
  return adminGet<AdminPost>(token, `/posts/admin/${encodeURIComponent(slug)}`);
}

export function listAllProjects(token: string) {
  return adminGet<AdminProject[]>(token, "/projects/admin/all").then((r) => r ?? []);
}

export function getProjectAny(token: string, slug: string) {
  return adminGet<AdminProject>(token, `/projects/admin/${encodeURIComponent(slug)}`);
}

export function listMessages(token: string) {
  return adminGet<ContactMessage[]>(token, "/contact").then((r) => r ?? []);
}

export type AdminFeedbackReport = {
  id: string;
  studentEmail: string;
  studentName: string | null;
  type: string;
  message: string;
  screenshotName: string | null;
  status: string;
  reviewedAt: string | null;
  createdAt: string;
};

export function listFeedbackReports(token: string) {
  return adminGet<AdminFeedbackReport[]>(token, "/feedback-reports").then((r) => r ?? []);
}

export function listAllEducation(token: string) {
  return adminGet<AdminEducation[]>(token, "/education/admin/all").then((r) => r ?? []);
}

export function getEducationAny(token: string, id: string) {
  return adminGet<AdminEducation>(token, `/education/admin/${encodeURIComponent(id)}`);
}

export function listAllSkills(token: string) {
  return adminGet<AdminSkill[]>(token, "/skills/admin/all").then((r) => r ?? []);
}

export function getSkillAny(token: string, id: string) {
  return adminGet<AdminSkill>(token, `/skills/admin/${encodeURIComponent(id)}`);
}

export function listAllExperience(token: string) {
  return adminGet<AdminExperience[]>(token, "/experience/admin/all").then((r) => r ?? []);
}

export function getExperienceAny(token: string, id: string) {
  return adminGet<AdminExperience>(token, `/experience/admin/${encodeURIComponent(id)}`);
}

export function listAllCourses(token: string) {
  return adminGet<AdminCourse[]>(token, "/courses/admin/all").then((r) => r ?? []);
}

export function getCourseAny(token: string, id: string) {
  return adminGet<AdminCourse>(token, `/courses/admin/${encodeURIComponent(id)}`);
}

export function listCourseMaterials(token: string, courseId: string) {
  return adminGet<AdminCourseMaterial[]>(
    token,
    `/course-materials/admin/all?courseId=${encodeURIComponent(courseId)}`,
  ).then((result) => result ?? []);
}

export function getCourseMaterialAny(token: string, id: string) {
  return adminGet<AdminCourseMaterial>(token, `/course-materials/admin/${encodeURIComponent(id)}`);
}

export function listAllCertifications(token: string) {
  return adminGet<AdminCertification[]>(token, "/certifications/admin/all").then((r) => r ?? []);
}

export function getCertificationAny(token: string, id: string) {
  return adminGet<AdminCertification>(token, `/certifications/admin/${encodeURIComponent(id)}`);
}

export type AdminRevisionRequest = {
  id: string;
  thesisProgressId: string;
  proposedNotes: string | null;
  proposedDriveLink: string | null;
  reason: string;
  status: "Menunggu" | "Disetujui" | "Ditolak" | "Dibatalkan";
  dosenNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  progress: {
    id: string;
    date: string;
    notes: string | null;
    driveLink: string | null;
    status: string;
  };
};

export function listRevisionRequestsForAdmin(token: string, studentId: string) {
  return adminGet<AdminRevisionRequest[]>(
    token,
    `/thesis-students/${encodeURIComponent(studentId)}/revisions`,
  ).then((r) => r ?? []);
}

export type AdminAnnouncement = {
  id: string;
  title: string;
  body: string;
  urgent: boolean;
  audience: "all" | "selected";
  status: "sending" | "sent";
  recipientCount: number;
  createdAt: string;
  sentAt: string | null;
  counts: { sent: number; skipped: number; failed: number; pending: number };
};

export function listAnnouncements(token: string) {
  return adminGet<AdminAnnouncement[]>(token, "/announcements").then((r) => r ?? []);
}

export function listAllThesisStudents(token: string) {
  return adminGet<AdminThesisStudent[]>(token, "/thesis-students").then((r) => r ?? []);
}

export type AdminThesisStudentWithProgress = AdminThesisStudent & {
  bimbinganCount: number;
  phase: string | null;
  percent: number;
  stageLabel: string;
  needsAttention: boolean;
  attentionStatus: string | null;
  attentionNote: string | null;
  plagiarismCheckCount: number;
  latestPlagiarismStatus: string | null;
  /** Has an approved (Disetujui) seminar proposal approval letter. */
  proposalApproved: boolean;
  /** Has an approved (Disetujui) final defence approval letter. */
  sidangApproved: boolean;
  /** Booking block after auto-cancelled sessions; null when not blocked. */
  bimbinganBlock: { kind: "temporary" | "permanent"; since: string; until: string | null } | null;
};

export function listThesisStudentsWithProgress(token: string) {
  return adminGet<AdminThesisStudentWithProgress[]>(
    token,
    "/thesis-students/admin/with-progress",
  ).then((r) => r ?? []);
}

export function getThesisStudentAny(token: string, id: string) {
  return adminGet<AdminThesisStudent>(token, `/thesis-students/${encodeURIComponent(id)}`);
}

export type AdminThesisStudentRequest = {
  id: string;
  nim: string;
  name: string;
  email: string;
  thesisTitle: string;
  status: "Pending" | "Approved" | "Rejected";
  rejectionReason: string | null;
  reviewedAt: string | null;
  resultingStudentId: string | null;
  createdAt: string;
  updatedAt: string;
};

export function listThesisStudentRequests(token: string, status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return adminGet<AdminThesisStudentRequest[]>(token, `/thesis-students/requests${query}`).then(
    (r) => r ?? [],
  );
}

export type AdminPerwalianRequest = {
  id: string;
  nim: string;
  email: string;
  angkatan: number;
  sks: number | null;
  status: "Pending" | "Approved" | "Rejected";
  rejectionReason: string | null;
  createdAt: string;
};

export function listPerwalianRequests(token: string) {
  return adminGet<AdminPerwalianRequest[]>(token, "/perwalian/requests").then((r) => r ?? []);
}

export type AdminPerwalianIssue = {
  id: string;
  studentEmail: string;
  nim: string;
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

export function listPerwalianIssues(token: string) {
  return adminGet<AdminPerwalianIssue[]>(token, "/perwalian/issues").then((r) => r ?? []);
}

export type AdminPlagiarismCheck = {
  id: string;
  driveFolderLink: string;
  examDate: string;
  bapDocumentName: string;
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  similarityPercent: number | null;
  dosenNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  thesisStudent: { nim: string; name: string | null; email: string | null };
};

export function listPlagiarismChecks(token: string) {
  return adminGet<AdminPlagiarismCheck[]>(token, "/plagiarism-checks").then((r) => r ?? []);
}

export type AdminThesisProgress = {
  id: string;
  date: string;
  notes: string | null;
  driveLink: string | null;
  fileName: string | null;
  dosenNotes: string | null;
  status: string;
  category: string | null;
  lateFillUntil: string | null;
  /** "Buka edit 24 jam": when the dosen last reopened the entry, and until when. */
  reopenedAt?: string | null;
  reopenedUntil?: string | null;
  /** When the session this entry belongs to ended (WIB wall clock, as an instant). */
  sessionEndsAt?: string | null;
  /** Set when the dosen cancelled the session this entry belongs to. */
  cancelledAt?: string | null;
};

export type AdminThesisLogbook = {
  id: string;
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  submissionNote: string | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
  sessionCount: number;
  snapshotHash: string;
  student: { name: string | null; nim: string };
  snapshot: {
    student: { name: string; nim: string; thesisTitle: string };
    sessions: { date: string; activity: string }[];
  };
};

export function listThesisLogbooksForAdmin(token: string) {
  return adminGet<AdminThesisLogbook[]>(token, "/thesis-students/logbooks").then((r) => r ?? []);
}

export type AdminThesisApprovalLetter = {
  id: string;
  type: "proposal" | "sidang";
  status: "Menunggu" | "Disetujui" | "Perlu Revisi";
  submissionNote: string | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
  snapshotHash: string;
  student: { name: string | null; nim: string };
  snapshot: {
    student: { name: string; nim: string; thesisTitle: string };
    type: "proposal" | "sidang";
    issuedDate: string;
  };
};

export function listThesisApprovalLettersForAdmin(token: string) {
  return adminGet<AdminThesisApprovalLetter[]>(token, "/thesis-students/approval-letters").then(
    (r) => r ?? [],
  );
}

export type AdminThesisDocument = {
  id: string;
  category: string;
  title: string | null;
  driveLink: string;
  status: string;
  dosenNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  /** The riwayat entry this document was submitted with; null if it stands alone. */
  thesisProgressId?: string | null;
};

export function listThesisProgressForAdmin(token: string, studentId: string) {
  return adminGet<AdminThesisProgress[]>(
    token,
    `/thesis-students/${encodeURIComponent(studentId)}/progress`,
  ).then((r) => r ?? []);
}

export type AdminBimbinganBooking = {
  bookingId: string;
  activityId: string;
  /** True when the dosen cancelled this session; it no longer counts for the student. */
  cancelled: boolean;
  cancelledReason: string | null;
  /** True when the dosen added this student outside the slot's quota. */
  extra: boolean;
  /** True for a one-off session the dosen recorded by hand ("Catat bimbingan manual"). */
  manual?: boolean;
  studentId: string;
  date: string;
  startTime: string;
  endTime: string;
  studentName: string;
  studentScheme: string | null;
  topic: string | null;
  chapter: string | null;
  progressSubmitted: boolean;
  order: number;
  quota: number | null;
  bimbinganMode: BimbinganMode | null;
  /** Non-null only for bookings on hybrid sessions. */
  seatMode: SeatMode | null;
  fillDeadlineHours?: number;
  fillReminderHours?: number | null;
};

export type AdminActivityItem = {
  type: "progress" | "completed" | "document" | "booking";
  studentName: string;
  message: string;
  at: string;
};

export type ThesisDashboardSummary = {
  totalStudents: number;
  weekScheduleCount: number;
  followUpCount: number;
  newDocumentsCount: number;
  readyForDefenseCount: number;
  readyForProposalCount: number;
  weekSchedule: AdminBimbinganBooking[];
  followUp: { studentId: string; studentName: string; status: string; note: string }[];
  recentActivity: AdminActivityItem[];
  progress: {
    studentId: string;
    studentName: string;
    phase: string | null;
    bimbinganCount: number;
    percent: number;
    stageLabel: string;
  }[];
  recentDocuments: {
    studentName: string;
    category: string;
    title: string | null;
    driveLink: string;
    date: string;
  }[];
  monthlyActivity: { month: string; label: string; selesai: number; menunggu: number }[];
  progressByStage: { stage: string; count: number }[];
};

export function getThesisDashboardSummary(token: string) {
  return adminGet<ThesisDashboardSummary>(token, "/thesis-students/dashboard/summary");
}

export function listAllThesisBookings(token: string) {
  return adminGet<AdminBimbinganBooking[]>(token, "/thesis-students/dashboard/bookings").then(
    (r) => r ?? [],
  );
}

export function listAllThesisActivity(token: string) {
  return adminGet<AdminActivityItem[]>(token, "/thesis-students/dashboard/activity").then(
    (r) => r ?? [],
  );
}

export function listThesisDocumentsForAdmin(token: string, studentId: string) {
  return adminGet<AdminThesisDocument[]>(
    token,
    `/thesis-students/${encodeURIComponent(studentId)}/documents`,
  ).then((r) => r ?? []);
}

export function listAllScheduleActivities(token: string) {
  return adminGet<AdminScheduleActivity[]>(token, "/schedule-activities/admin/all").then(
    (result) => result ?? [],
  );
}

export function getScheduleActivityAny(token: string, id: string) {
  return adminGet<AdminScheduleActivity>(
    token,
    `/schedule-activities/admin/${encodeURIComponent(id)}`,
  );
}

export type AdminScheduleBookingEntry = {
  id: string;
  date: string;
  thesisStudent: { id: string; nim: string; name: string | null; email: string | null };
  /** Non-null only for bookings on hybrid sessions. */
  seatMode: SeatMode | null;
  /** Set when the booking no longer holds a seat: auto-cancelled (missing riwayat) or cancelled by the dosen. */
  noShowAt?: string | null;
  cancelledAt?: string | null;
  /** Set when the dosen added the student outside the quota. */
  addedByDosenAt?: string | null;
};

export function listActivityBookings(token: string, activityId: string) {
  return adminGet<AdminScheduleBookingEntry[]>(
    token,
    `/schedule-activities/${encodeURIComponent(activityId)}/bookings/all`,
  ).then((r) => r ?? []);
}

export type AdminCommentSummary = { id: string; status: string };

/** Just enough of each comment to count how many need moderation — the
 * dashboard doesn't render the list itself. */
export function listCommentsForAdmin(token: string, status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return adminGet<AdminCommentSummary[]>(token, `/comments/admin/all${query}`).then((r) => r ?? []);
}

export type AdminActivityLogEntry = {
  id: string;
  category: string;
  action: string;
  actor: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
  success: boolean;
  ipAddress: string | null;
  browser: string | null;
  os: string | null;
  userAgent: string | null;
  createdAt: string;
};

/** The most recent activity across the whole site, for the dashboard's feed —
 * same rows the Activity Logs page lists, just the first page of them. */
export function getRecentActivity(token: string, pageSize = 6) {
  return adminGet<{ items: AdminActivityLogEntry[] }>(
    token,
    `/activity-logs?pageSize=${pageSize}`,
  ).then((r) => r?.items ?? []);
}

export function getVisitorAnalytics(token: string, days = 30, limit = 25) {
  return adminGet<VisitorAnalytics>(token, `/visitors/admin/analytics?days=${days}&limit=${limit}`);
}

export function listSiteUsers(token: string) {
  return adminGet<SiteUser[]>(token, "/site-users").then((r) => r ?? []);
}

export function getSecurityOverview(token: string) {
  return adminGet<SecurityOverview>(token, "/site-users/security-overview");
}

export function getSiteUsersSummary(token: string) {
  return adminGet<SiteUsersSummary>(token, "/site-users/summary");
}

export function getMenuVisibility(token: string) {
  return adminGet<Record<string, boolean>>(token, "/site-settings/menu-visibility").then(
    (r) => r ?? {},
  );
}

export function getCodeTheme(token: string) {
  return adminGet<{ theme: string }>(token, "/site-settings/code-theme").then(
    (r) => r?.theme ?? "github-dark",
  );
}

export function getCommentsEnabled(token: string) {
  return adminGet<{ enabled: boolean }>(token, "/site-settings/comments-enabled").then(
    (r) => r?.enabled ?? true,
  );
}

export function getAccessibilityEnabled(token: string) {
  return adminGet<{ enabled: boolean }>(token, "/site-settings/accessibility-enabled").then(
    (r) => r?.enabled ?? true,
  );
}

export type AdminBlogNewsletterSettings = {
  enabled: boolean;
  sendWelcomeEmail: boolean;
  autoNotifyOnPublish: boolean;
  showOnBlogList: boolean;
  showOnArticlePage: boolean;
};

export const DEFAULT_BLOG_NEWSLETTER_SETTINGS: AdminBlogNewsletterSettings = {
  enabled: true,
  sendWelcomeEmail: true,
  autoNotifyOnPublish: false,
  showOnBlogList: true,
  showOnArticlePage: true,
};

export function getBlogNewsletterSettingsAdmin(token: string) {
  return adminGet<AdminBlogNewsletterSettings>(token, "/site-settings/blog-newsletter").then(
    (r) => (r ? { ...DEFAULT_BLOG_NEWSLETTER_SETTINGS, ...r } : DEFAULT_BLOG_NEWSLETTER_SETTINGS),
  );
}

export type AdminCookieConsentSettings = {
  enabled: boolean;
  privacyUrl: string;
  impressumUrl: string;
};

export const DEFAULT_COOKIE_CONSENT_SETTINGS: AdminCookieConsentSettings = {
  enabled: true,
  privacyUrl: "/privacy",
  impressumUrl: "/impressum",
};

export function getCookieConsentSettingsAdmin(token: string) {
  return adminGet<AdminCookieConsentSettings>(token, "/site-settings/cookie-consent").then(
    (r) => (r ? { ...DEFAULT_COOKIE_CONSENT_SETTINGS, ...r } : DEFAULT_COOKIE_CONSENT_SETTINGS),
  );
}

export type AdminBlogSubscriber = {
  id: string;
  email: string;
  status: "Active" | "Unsubscribed";
  subscribedAt: string;
  unsubscribedAt: string | null;
  updatedAt: string;
  user: {
    name: string | null;
    picture: string | null;
    lastLoginAt: string | null;
    loginCount: number;
  } | null;
  engagement: {
    likes: number;
    bookmarks: number;
    comments: number;
  };
};

export type AdminSubscriberPostMetric = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  published: boolean;
  publishedAt: string | null;
  scheduledAt: string | null;
  updatedAt: string;
  categories: { name: string; slug: string }[];
  viewCount: number;
  likeCount: number;
  bookmarkCount: number;
  commentCount: number;
};

export type AdminSubscribersOverview = {
  subscribers: AdminBlogSubscriber[];
  summary: {
    totalSubscribers: number;
    activeSubscribers: number;
    unsubscribedCount: number;
    newLast7Days: number;
    newLast30Days: number;
    smtpConfigured: boolean;
  };
  blogStats: {
    totalPosts: number;
    publishedPosts: number;
    draftPosts: number;
    scheduledPosts: number;
    totalViews: number;
    totalLikes: number;
    totalBookmarks: number;
    totalComments: number;
    pendingComments: number;
    topPosts: AdminSubscriberPostMetric[];
    posts: AdminSubscriberPostMetric[];
  };
};

export function getBlogSubscribersOverview(token: string) {
  return adminGet<AdminSubscribersOverview>(token, "/posts/admin/subscribers");
}

export type AdminPageThemes = {
  home: { enabled: string[]; default: string };
  about: { enabled: string[]; default: string };
};

// What the site does when nothing is saved: every theme on, home opens on
// "window", About on "city". Mirrors the backend's DEFAULT_PAGE_THEMES.
export const DEFAULT_ADMIN_PAGE_THEMES: AdminPageThemes = {
  home: { enabled: ["classic", "window"], default: "window" },
  about: { enabled: ["city", "ocean"], default: "city" },
};

export function getPageThemes(token: string) {
  return adminGet<AdminPageThemes>(token, "/site-settings/page-themes").then(
    (r) => r ?? DEFAULT_ADMIN_PAGE_THEMES,
  );
}

/**
 * The About page's saved copy overrides, per language (empty = built-in text).
 * Read from the admin-only endpoint: unlike the public one it keeps draft projects.
 */
export function getAboutPage(token: string) {
  return adminGet<AboutOverrides>(token, "/site-settings/about-page/admin").then(
    (r) => r ?? EMPTY_ABOUT_OVERRIDES,
  );
}

export type GeneralSiteSettings = {
  siteTitle: string;
  tagline: string;
  logoUrl: string | null;
};

export function getGeneralSettings(token: string) {
  return adminGet<GeneralSiteSettings>(token, "/site-settings/general").then(
    (r) => r ?? { siteTitle: "Ilham F. Ashari", tagline: "", logoUrl: null },
  );
}

export type AdminSocialPlatform =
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

export type AdminSocialLink = {
  platform: AdminSocialPlatform;
  label: string;
  username: string;
  url: string;
  enabled: boolean;
};

const DEFAULT_ADMIN_SOCIAL_LINKS: AdminSocialLink[] = [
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

export function getSocialLinksAdmin(token: string) {
  return adminGet<{ links?: AdminSocialLink[] }>(token, "/site-settings/social-links").then(
    (r) => (Array.isArray(r?.links) ? r.links : DEFAULT_ADMIN_SOCIAL_LINKS),
  );
}

export type MaintenanceSettings = {
  enabled: boolean;
  message: string;
  endAt: string | null;
  adminBypass: boolean;
};

const DEFAULT_MAINTENANCE_SETTINGS: MaintenanceSettings = {
  enabled: false,
  message:
    "Situs sedang dalam pemeliharaan. Mohon maaf atas ketidaknyamanannya, silakan kembali lagi nanti.",
  endAt: null,
  adminBypass: true,
};

export function getMaintenanceSettings(token: string) {
  return adminGet<MaintenanceSettings>(token, "/site-settings/maintenance").then(
    (r) => r ?? DEFAULT_MAINTENANCE_SETTINGS,
  );
}

export type AdminBackup = {
  id: string;
  createdAt: string;
  triggeredBy: string;
  includesDatabase: boolean;
  includesFiles: boolean;
  dbSizeBytes: number | null;
  filesSizeBytes: number | null;
  status: "success" | "partial" | "failed";
  error: string | null;
};

export type AdminBackupSettings = {
  autoBackupEnabled: boolean;
  frequency: "daily" | "weekly" | "monthly";
  retentionDays: number;
};

const DEFAULT_BACKUP_SETTINGS: AdminBackupSettings = {
  autoBackupEnabled: false,
  frequency: "daily",
  retentionDays: 30,
};

export function listBackups(token: string) {
  return adminGet<AdminBackup[]>(token, "/backups").then((r) => r ?? []);
}

export function getBackupSettings(token: string) {
  return adminGet<AdminBackupSettings>(token, "/backups/settings").then(
    (r) => r ?? DEFAULT_BACKUP_SETTINGS,
  );
}

export type AdminStudentBooking = {
  bookingId: string;
  date: string;
  title: string;
  startTime: string;
  endTime: string;
  location: string | null;
  /** scheduled | filled | no_show | late_open | late_expired */
  state: "scheduled" | "filled" | "no_show" | "late_open" | "late_expired";
  noShowAt: string | null;
  lateFillGrantedAt: string | null;
  lateFillUntil: string | null;
  lateFillNote: string | null;
  /** Set when the dosen added the student by hand (e.g. to a session that had already ended). */
  addedByDosenAt?: string | null;
  /** True when the session is a one-off the dosen recorded by hand. */
  manual?: boolean;
  bimbinganMode: BimbinganMode | null;
  /** Non-null only for bookings on hybrid sessions. */
  seatMode: SeatMode | null;
  fillDeadlineHours?: number;
  fillReminderHours?: number | null;
};

export type AdminPerwalianDocument = {
  id: string;
  title: string;
  originalName: string | null;
  sourceType: "pdf" | "pptx" | "google_docs" | "google_sheets" | "google_slides";
  sourceUrl: string | null;
  order: number;
  published: boolean;
  pageCount: number | null;
  status: "Processing" | "Ready" | "Failed";
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { chunks: number };
};

export function listPerwalianDocuments(token: string) {
  return adminGet<AdminPerwalianDocument[]>(token, "/perwalian-chatbot/documents").then(
    (r) => r ?? [],
  );
}

export type AdminPerwalianChatSettings = {
  enabled: boolean;
  provider: string | null;
  model: string | null;
  systemPrompt: string;
  dailyQuestionLimit: number;
  hasApiKey: boolean;
  updatedAt: string | null;
};

export function getPerwalianChatSettings(token: string) {
  return adminGet<AdminPerwalianChatSettings>(token, "/perwalian-chatbot/settings");
}

export type AdminPerwalianChatLog = {
  id: string;
  studentEmail: string;
  question: string;
  answer: string;
  mode: "search" | "llm";
  sourcesJson: string;
  createdAt: string;
};

export function listPerwalianChatLogs(token: string, take = 50) {
  return adminGet<AdminPerwalianChatLog[]>(token, `/perwalian-chatbot/logs?take=${take}`).then(
    (r) => r ?? [],
  );
}

export type AdminPerwalianChatStats = {
  totalQuestions: number;
  questionsToday: number;
  uniqueStudents: number;
};

export function getPerwalianChatStats(token: string) {
  return adminGet<AdminPerwalianChatStats>(token, "/perwalian-chatbot/stats").then(
    (r) => r ?? { totalQuestions: 0, questionsToday: 0, uniqueStudents: 0 },
  );
}

export type AdminQualityDocument = {
  id: string;
  title: string;
  originalName: string | null;
  sourceType: "pdf" | "docx" | "xlsx" | "md" | "google_docs" | "google_sheets" | "google_slides";
  sourceUrl: string | null;
  order: number;
  published: boolean;
  pageCount: number | null;
  status: "Processing" | "Ready" | "Failed";
  errorMessage: string | null;
  // Plain column, not a relation count — this feature has no chunk table of
  // its own, LlamaIndex owns chunk/vector persistence itself.
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
};

export function listQualityDocuments(token: string) {
  return adminGet<AdminQualityDocument[]>(token, "/quality-chatbot/documents").then((r) => r ?? []);
}

export type AdminQualityChatSettings = {
  enabled: boolean;
  provider: string | null;
  model: string | null;
  systemPrompt: string;
  dailyQuestionLimit: number;
  temperature: number;
  topP: number;
  maxOutputTokens: number;
  hasApiKey: boolean;
  hasGroqApiKey: boolean;
  updatedAt: string | null;
};

export function getQualityChatSettings(token: string) {
  return adminGet<AdminQualityChatSettings>(token, "/quality-chatbot/settings");
}

export type AdminQualityChatLog = {
  id: string;
  adminUsername: string;
  question: string;
  answer: string;
  mode: "search" | "llm";
  sourcesJson: string;
  createdAt: string;
};

export function listQualityChatLogs(token: string, take = 50) {
  return adminGet<AdminQualityChatLog[]>(token, `/quality-chatbot/logs?take=${take}`).then(
    (r) => r ?? [],
  );
}

export function listStudentBookingsForAdmin(token: string, studentId: string) {
  return adminGet<AdminStudentBooking[]>(
    token,
    `/thesis-students/${encodeURIComponent(studentId)}/bookings`,
  ).then((r) => r ?? []);
}

export type AdminRoleSummary = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  isSystem: boolean;
  isActive: boolean;
  memberCount: number;
  moduleCount: number;
  uploadRuleCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminRoleModulePermission = {
  id: string;
  roleId: string;
  moduleKey: string;
  canView: boolean;
  canEdit: boolean;
};

export type AdminRoleMember = {
  id: string;
  username: string;
  createdAt: string;
};

export type AdminRoleDetail = AdminRoleSummary & {
  modulePermissions: AdminRoleModulePermission[];
  users: AdminRoleMember[];
};

export type AdminUserSummary = {
  id: string;
  username: string;
  roleId: string | null;
  role: { id: string; name: string } | null;
  createdAt: string;
};

export function listRoles(token: string) {
  return adminGet<AdminRoleSummary[]>(token, "/roles").then((r) => r ?? []);
}

export function getRoleDetail(token: string, id: string) {
  return adminGet<AdminRoleDetail>(token, `/roles/${encodeURIComponent(id)}`);
}

export function listAdminUsersSummary(token: string) {
  return adminGet<AdminUserSummary[]>(token, "/admin-users").then((r) => r ?? []);
}

export type AdminUploadRule = {
  endpointKey: string;
  name: string;
  description: string;
  method: string;
  path: string;
  moduleKey: string;
  allowedExtensions: string[];
  maxSizeKb: number;
  maxFiles: number;
  isActive: boolean;
  roles: { id: string; name: string }[];
};

export function listUploadRules(token: string) {
  return adminGet<AdminUploadRule[]>(token, "/upload-rules").then((r) => r ?? []);
}

/** Recent role/permission/upload-rule changes, for the "Log Aktivitas
 * Terakhir" panel on the Role & Hak Akses page — same rows the Activity Logs
 * page lists, filtered to the ones this page's own actions produce. */
export function getRoleActivity(token: string, pageSize = 5) {
  return adminGet<{ items: AdminActivityLogEntry[] }>(
    token,
    `/activity-logs?q=role&pageSize=${pageSize}&sort=newest`,
  ).then((r) => r?.items ?? []);
}
