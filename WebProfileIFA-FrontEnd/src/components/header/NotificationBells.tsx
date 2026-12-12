"use client";

import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { SeatMode } from "@/lib/bimbingan-mode";
import { Bell, BellRing, Bug, ClipboardCheck, Info, MessageSquare, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

type BookingRequest = {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  activityId: string;
  activityTitle: string;
  location: string | null;
};

type PendingReview = {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  notes: string | null;
};

type ModeSwitch = {
  bookingId: string;
  studentId: string;
  studentName: string;
  date: string;
  activityId: string;
  from: SeatMode;
  to: SeatMode;
  changedAt: string;
};

type NotificationsSummary = {
  bookingRequestsCount: number;
  pendingReviewCount: number;
  bookingRequests: BookingRequest[];
  pendingReviews: PendingReview[];
  /** Student seat-mode switches, newest first (max 20). */
  modeSwitches: ModeSwitch[];
};

type MissingQuotaAlert = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
};

type PendingRegistrationRequest = {
  id: string;
  nim: string;
  name: string;
  createdAt: string;
};

type AdminPlagiarismCheck = {
  id: string;
  status: string;
  createdAt: string;
  thesisStudent: { nim: string; name: string | null };
};

type AdminThesisDocumentAwaitingReview = {
  id: string;
  thesisStudentId: string;
  category: string;
  createdAt: string;
  thesisStudent: { nim: string; name: string | null };
};

type AdminApprovalLetter = {
  id: string;
  type: "proposal" | "sidang";
  status: string;
  submittedAt: string;
  student: { nim: string; name: string | null };
};

const APPROVAL_LETTER_TYPE_LABEL: Record<"proposal" | "sidang", string> = {
  proposal: msg("Persetujuan Seminar Proposal"),
  sidang: msg("Persetujuan Sidang Akhir"),
};

type SuspiciousLogin = {
  id: string;
  browser: string | null;
  os: string | null;
  city: string | null;
  country: string | null;
  newDevice: boolean;
  newLocation: boolean;
  createdAt: string;
};

// Everything here also fires an email (notifyAdminMissingQuota,
// notifyAdminNewRegistrationRequest, notifyAdminNewPlagiarismCheck) — this
// bell surfaces the same sources so admin doesn't have to be reading email
// to notice them, unioned into one list since none of them warrants its own
// dedicated bell icon the way bookings/reviews do.
type InfoItem = {
  id: string;
  kind:
    | "missing_quota"
    | "registration_request"
    | "plagiarism_new"
    | "document_new"
    | "approval_letter_new"
    | "suspicious_login";
  title: string;
  message: string;
  link: string;
  occurredAt: string;
};

type PendingComment = {
  id: string;
  authorName: string | null;
  authorEmail: string;
  content: string;
  createdAt: string;
  post: { title: string; slug: string };
};

type FeedbackReport = {
  id: string;
  studentEmail: string;
  studentName: string | null;
  type: string;
  message: string;
  status: string;
  createdAt: string;
};

type Category = "bookings" | "reviews" | "info" | "comments" | "feedback";

const POLL_INTERVAL_MS = 60_000;
const SEEN_BOOKINGS_KEY = "admin-notif-seen-bookings";
const SEEN_MODE_SWITCHES_KEY = "admin-notif-seen-mode-switches";
const SEEN_REVIEWS_KEY = "admin-notif-seen-reviews";
const SEEN_INFO_KEY = "admin-notif-seen-info";
const SEEN_COMMENTS_KEY = "admin-notif-seen-comments";
const SEEN_FEEDBACK_KEY = "admin-notif-seen-feedback";

function loadSeenIds(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSeenIds(key: string, ids: Set<string>) {
  try {
    // Cap so this can never grow unbounded across months of use.
    localStorage.setItem(key, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // Private-mode/blocked storage — the badge just won't remember "seen".
  }
}

// A student can switch back and forth on the same booking, so a switch is
// identified by booking AND change time: a second switch shows up as new again.
const modeSwitchKey = (item: ModeSwitch) => `${item.bookingId}|${item.changedAt}`;

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

const bellButtonClass =
  "dropdown-toggle relative flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white";

export function NotificationBells() {
  const locale = useLocale();
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value));
  // "Mon, 9 Nov" — the session date of a mode switch, which is always upcoming
  // or this week, so the year is noise.
  const formatSessionDay = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(value));
  const t = useT();
  const [summary, setSummary] = useState<NotificationsSummary | null>(null);
  const [infoItems, setInfoItems] = useState<InfoItem[]>([]);
  const [pendingComments, setPendingComments] = useState<PendingComment[]>([]);
  const [newFeedbackReports, setNewFeedbackReports] = useState<FeedbackReport[]>([]);
  const [openBookings, setOpenBookings] = useState(false);
  const [openReviews, setOpenReviews] = useState(false);
  const [openInfo, setOpenInfo] = useState(false);
  const [openComments, setOpenComments] = useState(false);
  const [openFeedback, setOpenFeedback] = useState(false);
  const [seenBookingIds, setSeenBookingIds] = useState<Set<string>>(new Set());
  const [seenModeSwitchKeys, setSeenModeSwitchKeys] = useState<Set<string>>(new Set());
  const [seenReviewIds, setSeenReviewIds] = useState<Set<string>>(new Set());
  const [seenInfoIds, setSeenInfoIds] = useState<Set<string>>(new Set());
  const [seenCommentIds, setSeenCommentIds] = useState<Set<string>>(new Set());
  const [seenFeedbackIds, setSeenFeedbackIds] = useState<Set<string>>(new Set());
  // On mobile, the 5 icons collapse into one bell that opens an accordion of
  // the same 5 categories — this tracks that single bell and which section
  // (if any) is expanded inside it.
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<Category | null>(null);

  useEffect(() => {
    // localStorage isn't available during SSR, so seed these client-side.
    setSeenBookingIds(loadSeenIds(SEEN_BOOKINGS_KEY));
    setSeenModeSwitchKeys(loadSeenIds(SEEN_MODE_SWITCHES_KEY));
    setSeenReviewIds(loadSeenIds(SEEN_REVIEWS_KEY));
    setSeenInfoIds(loadSeenIds(SEEN_INFO_KEY));
    setSeenCommentIds(loadSeenIds(SEEN_COMMENTS_KEY));
    setSeenFeedbackIds(loadSeenIds(SEEN_FEEDBACK_KEY));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/comments?status=Pending", { cache: "no-store" });
        if (!res.ok) return;
        const data: PendingComment[] = await res.json();
        if (!cancelled) setPendingComments(data);
      } catch {
        // Silently skip — the bell just stays at its last known state.
      }
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/feedback-reports", { cache: "no-store" });
        if (!res.ok) return;
        const data: FeedbackReport[] = await res.json();
        if (!cancelled) setNewFeedbackReports(data.filter((item) => item.status === "Baru"));
      } catch {
        // Silently skip — the bell just stays at its last known state.
      }
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/admin/thesis-students/notifications-summary", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled) setSummary(data);
      } catch {
        // Silently skip — the bells just stay at their last known state.
      }
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [
          quotaRes,
          requestsRes,
          plagiarismRes,
          documentsRes,
          approvalLettersRes,
          suspiciousLoginsRes,
        ] = await Promise.all([
          fetch("/api/admin/schedule-activities/notifications/missing-quota", {
            cache: "no-store",
          }),
          fetch("/api/admin/thesis-students/requests?status=Pending", { cache: "no-store" }),
          fetch("/api/admin/plagiarism-checks", { cache: "no-store" }),
          fetch("/api/admin/thesis-students/documents/needing-review", { cache: "no-store" }),
          fetch("/api/admin/thesis-approval-letters", { cache: "no-store" }),
          fetch("/api/admin/security/suspicious-logins", { cache: "no-store" }),
        ]);
        const quota: MissingQuotaAlert[] = quotaRes.ok ? await quotaRes.json() : [];
        const requests: PendingRegistrationRequest[] = requestsRes.ok
          ? await requestsRes.json()
          : [];
        const plagiarismAll: AdminPlagiarismCheck[] = plagiarismRes.ok
          ? await plagiarismRes.json()
          : [];
        const plagiarism = plagiarismAll.filter((item) => item.status === "Menunggu");
        const documentsNeedingReview: AdminThesisDocumentAwaitingReview[] = documentsRes.ok
          ? await documentsRes.json()
          : [];
        const approvalLettersAll: AdminApprovalLetter[] = approvalLettersRes.ok
          ? await approvalLettersRes.json()
          : [];
        const pendingApprovalLetters = approvalLettersAll.filter(
          (item) => item.status === "Menunggu",
        );
        const suspiciousLogins: SuspiciousLogin[] = suspiciousLoginsRes.ok
          ? await suspiciousLoginsRes.json()
          : [];

        const items: InfoItem[] = [
          ...quota.map((item) => ({
            id: `quota-${item.id}`,
            kind: "missing_quota" as const,
            title: t("Kuota bimbingan belum diatur"),
            message: `${item.title} · ${formatDate(item.date)} · ${item.startTime}-${item.endTime}`,
            link: "/admin-ifa/schedule",
            // No natural timestamp for a live "still missing" state — always
            // "now" so it never sinks to the bottom of the merged list.
            occurredAt: new Date().toISOString(),
          })),
          ...requests.map((item) => ({
            id: `request-${item.id}`,
            kind: "registration_request" as const,
            title: t("Permintaan pendaftaran bimbingan baru"),
            message: `${item.name} (${item.nim})`,
            link: "/admin-ifa/bimbingan/permintaan",
            occurredAt: item.createdAt,
          })),
          ...plagiarism.map((item) => ({
            id: `plagiarism-${item.id}`,
            kind: "plagiarism_new" as const,
            title: t("Pengajuan cek plagiarisme baru"),
            message: item.thesisStudent.name || item.thesisStudent.nim,
            link: "/admin-ifa/bimbingan/plagiarisme",
            occurredAt: item.createdAt,
          })),
          ...documentsNeedingReview.map((item) => ({
            id: `document-${item.id}`,
            kind: "document_new" as const,
            title: t("Dokumen TA baru · {category}", { category: item.category }),
            message: item.thesisStudent.name || item.thesisStudent.nim,
            link: `/admin-ifa/bimbingan/${item.thesisStudentId}/riwayat`,
            occurredAt: item.createdAt,
          })),
          ...pendingApprovalLetters.map((item) => ({
            id: `approval-letter-${item.id}`,
            kind: "approval_letter_new" as const,
            title: t(APPROVAL_LETTER_TYPE_LABEL[item.type]),
            message: item.student.name || item.student.nim,
            link: "/admin-ifa/bimbingan/persetujuan",
            occurredAt: item.submittedAt,
          })),
          ...suspiciousLogins.map((item) => ({
            id: `security-${item.id}`,
            kind: "suspicious_login" as const,
            title: t("Login baru terdeteksi"),
            message: [
              item.browser && item.os ? `${item.browser} · ${item.os}` : null,
              [item.city, item.country].filter(Boolean).join(", ") || null,
            ]
              .filter(Boolean)
              .join(" · "),
            link: "/admin-ifa/settings",
            occurredAt: item.createdAt,
          })),
        ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

        if (!cancelled) setInfoItems(items);
      } catch {
        // Silently skip — the bell just stays at its last known state.
      }
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const bookingRequests = summary?.bookingRequests ?? [];
  const pendingReviews = summary?.pendingReviews ?? [];
  const modeSwitches = summary?.modeSwitches ?? [];
  const unseenModeSwitches = modeSwitches.filter(
    (item) => !seenModeSwitchKeys.has(modeSwitchKey(item)),
  ).length;
  // Mode switches live in the same bell as booking requests.
  const unseenBookings =
    bookingRequests.filter((item) => !seenBookingIds.has(item.id)).length + unseenModeSwitches;
  const unseenReviews = pendingReviews.filter((item) => !seenReviewIds.has(item.id)).length;
  const unseenInfo = infoItems.filter((item) => !seenInfoIds.has(item.id)).length;
  const unseenComments = pendingComments.filter((item) => !seenCommentIds.has(item.id)).length;
  const unseenFeedback = newFeedbackReports.filter((item) => !seenFeedbackIds.has(item.id)).length;

  const markSeen = (category: Category) => {
    switch (category) {
      case "bookings":
        if (bookingRequests.length > 0) {
          const next = new Set(seenBookingIds);
          bookingRequests.forEach((item) => next.add(item.id));
          setSeenBookingIds(next);
          saveSeenIds(SEEN_BOOKINGS_KEY, next);
        }
        if (modeSwitches.length > 0) {
          const next = new Set(seenModeSwitchKeys);
          modeSwitches.forEach((item) => next.add(modeSwitchKey(item)));
          setSeenModeSwitchKeys(next);
          saveSeenIds(SEEN_MODE_SWITCHES_KEY, next);
        }
        break;
      case "reviews":
        if (pendingReviews.length > 0) {
          const next = new Set(seenReviewIds);
          pendingReviews.forEach((item) => next.add(item.id));
          setSeenReviewIds(next);
          saveSeenIds(SEEN_REVIEWS_KEY, next);
        }
        break;
      case "info":
        if (infoItems.length > 0) {
          const next = new Set(seenInfoIds);
          infoItems.forEach((item) => next.add(item.id));
          setSeenInfoIds(next);
          saveSeenIds(SEEN_INFO_KEY, next);
        }
        break;
      case "comments":
        if (pendingComments.length > 0) {
          const next = new Set(seenCommentIds);
          pendingComments.forEach((item) => next.add(item.id));
          setSeenCommentIds(next);
          saveSeenIds(SEEN_COMMENTS_KEY, next);
        }
        break;
      case "feedback":
        if (newFeedbackReports.length > 0) {
          const next = new Set(seenFeedbackIds);
          newFeedbackReports.forEach((item) => next.add(item.id));
          setSeenFeedbackIds(next);
          saveSeenIds(SEEN_FEEDBACK_KEY, next);
        }
        break;
      default:
        break;
    }
  };

  const toggleBookings = () => {
    const opening = !openBookings;
    setOpenBookings(opening);
    setOpenReviews(false);
    setOpenInfo(false);
    setOpenComments(false);
    setOpenFeedback(false);
    if (opening) markSeen("bookings");
  };

  const toggleReviews = () => {
    const opening = !openReviews;
    setOpenReviews(opening);
    setOpenBookings(false);
    setOpenInfo(false);
    setOpenComments(false);
    setOpenFeedback(false);
    if (opening) markSeen("reviews");
  };

  const toggleInfo = () => {
    const opening = !openInfo;
    setOpenInfo(opening);
    setOpenBookings(false);
    setOpenReviews(false);
    setOpenComments(false);
    setOpenFeedback(false);
    if (opening) markSeen("info");
  };

  const toggleComments = () => {
    const opening = !openComments;
    setOpenComments(opening);
    setOpenBookings(false);
    setOpenReviews(false);
    setOpenInfo(false);
    setOpenFeedback(false);
    if (opening) markSeen("comments");
  };

  const toggleFeedback = () => {
    const opening = !openFeedback;
    setOpenFeedback(opening);
    setOpenBookings(false);
    setOpenReviews(false);
    setOpenInfo(false);
    setOpenComments(false);
    if (opening) markSeen("feedback");
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setMobileSection(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  // Mobile: one bell, an accordion of the 5 categories inside it.
  const totalUnseen = unseenBookings + unseenReviews + unseenInfo + unseenComments + unseenFeedback;

  const toggleMobile = () => {
    const opening = !mobileOpen;
    setMobileOpen(opening);
    if (!opening) setMobileSection(null);
  };

  const toggleMobileSection = (category: Category) => {
    const next = mobileSection === category ? null : category;
    setMobileSection(next);
    if (next) markSeen(next);
  };

  const closeMobile = () => {
    setMobileOpen(false);
    setMobileSection(null);
  };

  const renderBookingsList = (onNavigate: () => void) => (
    <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pt-2">
      {bookingRequests.length === 0 && modeSwitches.length === 0 ? (
        <li className="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Belum ada permintaan baru.")}
        </li>
      ) : (
        bookingRequests.map((item) => (
          <li key={item.id}>
            <Link
              href={`/admin-ifa/schedule/${item.activityId}/bookings`}
              onClick={onNavigate}
              className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
            >
              <span className="font-medium text-gray-800 dark:text-white/90">
                {item.studentName}
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {item.activityTitle} · {formatDate(item.date)}
                {item.location ? ` · ${item.location}` : ""}
              </span>
            </Link>
          </li>
        ))
      )}
      {modeSwitches.length > 0 && (
        <li className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
          {t("Ganti mode bimbingan")}
        </li>
      )}
      {modeSwitches.map((item) => (
        <li key={modeSwitchKey(item)}>
          <Link
            href={`/admin-ifa/schedule/${item.activityId}/bookings`}
            onClick={onNavigate}
            className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
          >
            <span className="font-medium text-gray-800 dark:text-white/90">
              {item.to === "async"
                ? t("{name} pindah ke Async", { name: item.studentName })
                : t("{name} pindah ke Sync Luring", { name: item.studentName })}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatSessionDay(item.date)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  const renderReviewsList = (onNavigate: () => void) => (
    <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pt-2">
      {pendingReviews.length === 0 ? (
        <li className="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Tidak ada progress menunggu review.")}
        </li>
      ) : (
        pendingReviews.map((item) => (
          <li key={item.id}>
            <Link
              href={`/admin-ifa/bimbingan/${item.studentId}/riwayat`}
              onClick={onNavigate}
              className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
            >
              <span className="font-medium text-gray-800 dark:text-white/90">
                {item.studentName}
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatDate(item.date)}
                {item.notes ? ` · ${item.notes}` : ""}
              </span>
            </Link>
          </li>
        ))
      )}
    </ul>
  );

  const renderInfoList = (onNavigate: () => void) => (
    <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pt-2">
      {infoItems.length === 0 ? (
        <li className="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Tidak ada info baru.")}
        </li>
      ) : (
        infoItems.map((item) => (
          <li key={item.id}>
            <Link
              href={item.link}
              onClick={onNavigate}
              className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
            >
              <span className="font-medium text-gray-800 dark:text-white/90">{item.title}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">{item.message}</span>
            </Link>
          </li>
        ))
      )}
    </ul>
  );

  const renderCommentsList = (onNavigate: () => void) => (
    <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pt-2">
      {pendingComments.length === 0 ? (
        <li className="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Tidak ada komentar menunggu moderasi.")}
        </li>
      ) : (
        pendingComments.map((item) => (
          <li key={item.id}>
            <Link
              href="/admin-ifa/comments"
              onClick={onNavigate}
              className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
            >
              <span className="font-medium text-gray-800 dark:text-white/90">
                {item.authorName || item.authorEmail}
              </span>
              <span className="line-clamp-1 text-xs text-gray-500 dark:text-gray-400">
                {item.content}
              </span>
              <span className="text-xs text-gray-400">{item.post.title}</span>
            </Link>
          </li>
        ))
      )}
    </ul>
  );

  const renderFeedbackList = (onNavigate: () => void) => (
    <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pt-2">
      {newFeedbackReports.length === 0 ? (
        <li className="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Tidak ada laporan baru.")}
        </li>
      ) : (
        newFeedbackReports.map((item) => (
          <li key={item.id}>
            <Link
              href="/admin-ifa/laporan"
              onClick={onNavigate}
              className="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-white/5"
            >
              <span className="font-medium text-gray-800 dark:text-white/90">
                {t(item.type)} · {item.studentName || item.studentEmail}
              </span>
              <span className="line-clamp-1 text-xs text-gray-500 dark:text-gray-400">
                {item.message}
              </span>
              <span className="text-xs text-gray-400">{formatDate(item.createdAt)}</span>
            </Link>
          </li>
        ))
      )}
    </ul>
  );

  const categoryDefs: {
    key: Category;
    label: string;
    Icon: typeof BellRing;
    count: number;
    render: (onNavigate: () => void) => ReactNode;
  }[] = [
    {
      key: "bookings",
      label: t("Permintaan & perubahan bimbingan"),
      Icon: BellRing,
      count: unseenBookings,
      render: renderBookingsList,
    },
    {
      key: "reviews",
      label: t("Menunggu catatan dosen"),
      Icon: ClipboardCheck,
      count: unseenReviews,
      render: renderReviewsList,
    },
    {
      key: "info",
      label: t("Info lainnya"),
      Icon: Info,
      count: unseenInfo,
      render: renderInfoList,
    },
    {
      key: "comments",
      label: t("Komentar menunggu moderasi"),
      Icon: MessageSquare,
      count: unseenComments,
      render: renderCommentsList,
    },
    {
      key: "feedback",
      label: t("Laporan saran & bug baru"),
      Icon: Bug,
      count: unseenFeedback,
      render: renderFeedbackList,
    },
  ];

  return (
    <div className="flex items-center gap-1">
      {/* Mobile: one bell replaces all 5 icons — an accordion inside it opens
          whichever category the admin taps. sm: and up shows the full row
          instead (below), so nothing here duplicates functionality, only
          how much of it is visible at once. */}
      <div className="relative flex sm:hidden">
        <button
          type="button"
          onClick={toggleMobile}
          aria-label={t("Notifikasi ({count} baru)", { count: totalUnseen })}
          title={t("Notifikasi")}
          className={bellButtonClass}
        >
          <Bell className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
          <Badge count={totalUnseen} />
        </button>
        {mobileOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-99999 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-label={t("Notifikasi")}
            >
              <div
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
                onClick={closeMobile}
              />
              <div className="relative flex max-h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark">
                <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                      <Bell className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-gray-800 dark:text-white/90">
                        {t("Notifikasi")}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t("Notifikasi ({count} baru)", { count: totalUnseen })}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeMobile}
                    aria-label={t("Tutup")}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-400 dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-2">
                  <div className="flex flex-col gap-0.5">
              {categoryDefs.map((cat) => (
                <div key={cat.key}>
                  <button
                    type="button"
                    onClick={() => toggleMobileSection(cat.key)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-gray-100 dark:hover:bg-white/5"
                  >
                    <cat.Icon
                      className="h-[1.05rem] w-[1.05rem] shrink-0 text-gray-500 dark:text-gray-400"
                      strokeWidth={1.75}
                    />
                    <span className="flex-1 font-medium text-gray-700 dark:text-gray-300">
                      {cat.label}
                    </span>
                    {cat.count > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
                        {cat.count > 99 ? "99+" : cat.count}
                      </span>
                    )}
                  </button>
                  {mobileSection === cat.key && (
                    <div className="border-t border-gray-100 pl-1 dark:border-gray-800">
                      {cat.render(closeMobile)}
                    </div>
                  )}
                </div>
              ))}
            </div>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </div>

      {/* sm: and up — the original 5 independent bells, unchanged. */}
      <div className="hidden items-center gap-1 sm:flex">
        <div className="relative">
          <button
            type="button"
            onClick={toggleBookings}
            aria-label={t("Permintaan & perubahan bimbingan dari mahasiswa ({unseenBookings} baru)", {
              unseenBookings,
            })}
            title={t("Permintaan & perubahan bimbingan dari mahasiswa")}
            className={bellButtonClass}
          >
            <BellRing className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
            <Badge count={unseenBookings} />
          </button>
          <Dropdown
            isOpen={openBookings}
            onClose={() => setOpenBookings(false)}
            className="w-80 p-2"
          >
            <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Permintaan & perubahan bimbingan")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t("7 hari terakhir")}</p>
            </div>
            {renderBookingsList(() => setOpenBookings(false))}
          </Dropdown>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={toggleReviews}
            aria-label={t("Progress menunggu catatan dosen ({unseenReviews})", { unseenReviews })}
            title={t("Progress menunggu catatan dosen")}
            className={bellButtonClass}
          >
            <ClipboardCheck className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
            <Badge count={unseenReviews} />
          </button>
          <Dropdown isOpen={openReviews} onClose={() => setOpenReviews(false)} className="w-80 p-2">
            <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Menunggu catatan dosen")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Progress yang belum direview")}
              </p>
            </div>
            {renderReviewsList(() => setOpenReviews(false))}
          </Dropdown>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={toggleInfo}
            aria-label={t("Info lainnya ({unseenInfo} baru)", { unseenInfo })}
            title={t("Kuota kosong, permintaan pendaftaran, dan pengajuan plagiarisme baru")}
            className={bellButtonClass}
          >
            <Info className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
            <Badge count={unseenInfo} />
          </button>
          <Dropdown isOpen={openInfo} onClose={() => setOpenInfo(false)} className="w-80 p-2">
            <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Info lainnya")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Kuota kosong, pendaftaran, dan cek plagiarisme")}
              </p>
            </div>
            {renderInfoList(() => setOpenInfo(false))}
          </Dropdown>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={toggleComments}
            aria-label={t("Komentar blog menunggu moderasi ({unseenComments} baru)", {
              unseenComments,
            })}
            title={t("Komentar blog menunggu moderasi")}
            className={bellButtonClass}
          >
            <MessageSquare className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
            <Badge count={unseenComments} />
          </button>
          <Dropdown
            isOpen={openComments}
            onClose={() => setOpenComments(false)}
            className="w-80 p-2"
          >
            <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Komentar menunggu moderasi")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t("Komentar blog baru")}</p>
            </div>
            {renderCommentsList(() => setOpenComments(false))}
          </Dropdown>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={toggleFeedback}
            aria-label={t("Laporan saran/bug baru ({unseenFeedback})", { unseenFeedback })}
            title={t("Laporan saran/bug baru")}
            className={bellButtonClass}
          >
            <Bug className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
            <Badge count={unseenFeedback} />
          </button>
          <Dropdown
            isOpen={openFeedback}
            onClose={() => setOpenFeedback(false)}
            className="w-80 p-2"
          >
            <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Laporan saran & bug baru")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t("Belum ditinjau")}</p>
            </div>
            {renderFeedbackList(() => setOpenFeedback(false))}
          </Dropdown>
        </div>
      </div>
    </div>
  );
}
