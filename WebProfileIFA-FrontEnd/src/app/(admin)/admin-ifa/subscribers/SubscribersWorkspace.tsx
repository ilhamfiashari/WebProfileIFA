"use client";

import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import {
  BarChart3,
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  Mail,
  MailCheck,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";
import { BlogNewsletterSettingsCard } from "../site-settings/BlogNewsletterSettingsCard";
import { CookieConsentSettingsCard } from "../site-settings/CookieConsentSettingsCard";
import type {
  BlogNewsletterSettingsData,
  BlogSubscriberItem,
  CookieConsentSettingsData,
  SubscriberPostMetric,
  SubscribersOverviewData,
} from "./types";

type ActiveTab = "subscribers" | "blogs" | "settings";
type StatusFilter = "all" | "Active" | "Unsubscribed";

const SUBSCRIBER_SORTS: AdminSortOption<BlogSubscriberItem>[] = [
  {
    value: "newest",
    label: msg("Terbaru daftar"),
    compare: (a, b) => new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime(),
  },
  {
    value: "oldest",
    label: msg("Terlama daftar"),
    compare: (a, b) => new Date(a.subscribedAt).getTime() - new Date(b.subscribedAt).getTime(),
  },
  {
    value: "email-asc",
    label: msg("Email A–Z"),
    compare: (a, b) => a.email.localeCompare(b.email),
  },
  {
    value: "engagement",
    label: msg("Interaksi tertinggi"),
    compare: (a, b) =>
      b.engagement.likes +
      b.engagement.bookmarks +
      b.engagement.comments -
      (a.engagement.likes + a.engagement.bookmarks + a.engagement.comments),
  },
];

const POST_SORTS: AdminSortOption<SubscriberPostMetric>[] = [
  {
    value: "views-desc",
    label: msg("Tayangan terbanyak"),
    compare: (a, b) => b.viewCount - a.viewCount,
  },
  {
    value: "updated-desc",
    label: msg("Terakhir diperbarui"),
    compare: (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  },
  {
    value: "engagement-desc",
    label: msg("Interaksi terbanyak"),
    compare: (a, b) =>
      b.likeCount + b.bookmarkCount + b.commentCount - (a.likeCount + a.bookmarkCount + a.commentCount),
  },
];

function subscriberSearchText(item: BlogSubscriberItem) {
  return [item.email, item.user?.name].filter(Boolean).join(" ");
}

function postSearchText(item: SubscriberPostMetric) {
  return [item.title, item.slug, ...item.categories.map((c) => c.name)].join(" ");
}

function initials(value: string) {
  return value.trim().slice(0, 2).toUpperCase() || "?";
}

function csvCell(value: string | number | null | undefined) {
  const raw = String(value ?? "");
  return `"${raw.replace(/"/g, '""')}"`;
}

export function SubscribersWorkspace({
  initialOverview,
  initialNewsletter,
  initialCookieConsent,
}: {
  initialOverview: SubscribersOverviewData;
  initialNewsletter: BlogNewsletterSettingsData;
  initialCookieConsent: CookieConsentSettingsData;
}) {
  const t = useT();
  const locale = useLocale();
  const [overview, setOverview] = useState<SubscribersOverviewData>(initialOverview);
  const [activeTab, setActiveTab] = useState<ActiveTab>("subscribers");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Add subscriber modal
  const [addOpen, setAddOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sendWelcomeOnAdd, setSendWelcomeOnAdd] = useState(true);
  const [adding, setAdding] = useState(false);

  // Detail modal
  const [detailItem, setDetailItem] = useState<BlogSubscriberItem | null>(null);

  // Broadcast form
  const publishedPosts = useMemo(
    () => overview.blogStats.posts.filter((p) => p.published),
    [overview.blogStats.posts],
  );
  const [broadcastMode, setBroadcastMode] = useState<"post" | "custom">("post");
  const [selectedPostSlug, setSelectedPostSlug] = useState<string>(publishedPosts[0]?.slug ?? "");
  const [broadcastSubject, setBroadcastSubject] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const fmtDateTime = (value: string | null) => {
    if (!value) return "—";
    return new Date(value).toLocaleString(intlTag(locale), {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const fmtNum = (value: number) => new Intl.NumberFormat(intlTag(locale)).format(value);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/posts/subscribers", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const next = (await res.json()) as SubscribersOverviewData;
      setOverview(next);
      setSelectedIds(new Set());
    } catch {
      setBanner({ kind: "err", text: t("Gagal menyegarkan data subscriber blog.") });
    } finally {
      setRefreshing(false);
    }
  };

  const filteredByStatus = useMemo(() => {
    if (statusFilter === "all") return overview.subscribers;
    return overview.subscribers.filter((s) => s.status === statusFilter);
  }, [overview.subscribers, statusFilter]);

  const subscriberTable = useAdminTable({
    items: filteredByStatus,
    searchText: subscriberSearchText,
    sortOptions: SUBSCRIBER_SORTS,
    initialSort: "newest",
  });

  const postTable = useAdminTable({
    items: overview.blogStats.posts,
    searchText: postSearchText,
    sortOptions: POST_SORTS,
    initialSort: "views-desc",
  });

  const allVisibleSelected =
    subscriberTable.visibleItems.length > 0 &&
    subscriberTable.visibleItems.every((item) => selectedIds.has(item.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const item of subscriberTable.visibleItems) next.delete(item.id);
      } else {
        for (const item of subscriberTable.visibleItems) next.add(item.id);
      }
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddSubscriber = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) return;
    setAdding(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/posts/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, sendWelcome: sendWelcomeOnAdd }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || t("Gagal menambahkan subscriber."));
      setNewEmail("");
      setAddOpen(false);
      await refresh();
      setBanner({
        kind: "ok",
        text: t("Subscriber {email} berhasil ditambahkan.", { email }),
      });
    } catch (caught) {
      setBanner({
        kind: "err",
        text: caught instanceof Error ? caught.message : t("Gagal menambahkan subscriber."),
      });
    } finally {
      setAdding(false);
    }
  };

  const handleToggleStatus = async (item: BlogSubscriberItem) => {
    const nextStatus = item.status === "Active" ? "Unsubscribed" : "Active";
    setBusyId(item.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/posts/subscribers/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
      await refresh();
      setBanner({
        kind: "ok",
        text:
          nextStatus === "Active"
            ? t("Subscriber {email} diaktifkan kembali.", { email: item.email })
            : t("Subscriber {email} dinonaktifkan.", { email: item.email }),
      });
    } catch {
      setBanner({ kind: "err", text: t("Gagal mengubah status subscriber.") });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: BlogSubscriberItem) => {
    if (
      !window.confirm(
        t('Hapus subscriber "{email}" secara permanen? Tindakan ini tidak dapat dibatalkan.', {
          email: item.email,
        }),
      )
    ) {
      return;
    }
    setBusyId(item.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/posts/subscribers/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      if (detailItem?.id === item.id) setDetailItem(null);
      await refresh();
      setBanner({ kind: "ok", text: t("Subscriber {email} dihapus.", { email: item.email }) });
    } catch {
      setBanner({ kind: "err", text: t("Gagal menghapus subscriber.") });
    } finally {
      setBusyId(null);
    }
  };

  const handleBulk = async (action: "activate" | "unsubscribe" | "delete") => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    if (
      action === "delete" &&
      !window.confirm(
        t("Hapus {count} subscriber terpilih secara permanen?", { count: ids.length }),
      )
    ) {
      return;
    }
    setBulkBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/posts/subscribers/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      if (!res.ok) throw new Error();
      await refresh();
      setBanner({
        kind: "ok",
        text: t("Aksi massal berhasil diterapkan ke {count} subscriber.", { count: ids.length }),
      });
    } catch {
      setBanner({ kind: "err", text: t("Gagal memproses aksi massal subscriber.") });
    } finally {
      setBulkBusy(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      [
        "Email",
        t("Nama Akun"),
        t("Status"),
        "Likes",
        "Bookmarks",
        t("Komentar"),
        t("Terdaftar"),
        t("Berhenti"),
      ],
      ...filteredByStatus.map((s) => [
        s.email,
        s.user?.name ?? "",
        s.status,
        s.engagement.likes,
        s.engagement.bookmarks,
        s.engagement.comments,
        s.subscribedAt,
        s.unsubscribedAt ?? "",
      ]),
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blog-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const prepareBroadcastForPost = (post: SubscriberPostMetric) => {
    setBroadcastMode("post");
    setSelectedPostSlug(post.slug);
    setBroadcastSubject(t("Artikel Baru: {title}", { title: post.title }));
    setBroadcastBody(post.summary);
    setActiveTab("blogs");
  };

  const sendBroadcast = async (isTest: boolean) => {
    if (sendingBroadcast) return;
    if (!isTest && overview.summary.activeSubscribers === 0) {
      setBanner({ kind: "err", text: t("Belum ada subscriber aktif untuk dikirimi email.") });
      return;
    }
    if (!isTest) {
      if (
        !window.confirm(
          t("Kirim email newsletter ini ke {count} subscriber aktif?", {
            count: overview.summary.activeSubscribers,
          }),
        )
      ) {
        return;
      }
    }
    setSendingBroadcast(true);
    setBanner(null);
    try {
      const payload = {
        ...(broadcastMode === "post" ? { postSlug: selectedPostSlug } : {}),
        ...(broadcastSubject.trim() ? { subject: broadcastSubject.trim() } : {}),
        ...(broadcastBody.trim() ? { body: broadcastBody.trim() } : {}),
        ...(isTest && testEmail.trim() ? { testEmail: testEmail.trim() } : {}),
      };
      const res = await fetch("/api/admin/posts/subscribers/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || t("Gagal mengirim email broadcast."));
      setBanner({
        kind: "ok",
        text: isTest
          ? t("Email uji coba terkirim ke {email}.", { email: testEmail.trim() })
          : t("Broadcast selesai: {sent} terkirim dari {attempted} subscriber aktif.", {
              sent: data?.sent ?? 0,
              attempted: data?.attempted ?? 0,
            }),
      });
    } catch (caught) {
      setBanner({
        kind: "err",
        text: caught instanceof Error ? caught.message : t("Gagal mengirim email broadcast."),
      });
    } finally {
      setSendingBroadcast(false);
    }
  };

  const { summary, blogStats } = overview;

  return (
    <div className="flex flex-col gap-6">
      {banner && (
        <Alert
          variant={banner.kind === "ok" ? "success" : "error"}
          title={banner.kind === "ok" ? t("Berhasil") : t("Terjadi kesalahan")}
          message={banner.text}
        />
      )}

      {/* Top KPI Summary Cards (Subscribers + Related Blog Management Stats) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <Users className="h-5 w-5" />
            </span>
            <Badge color="success">+{fmtNum(summary.newLast7Days)} {t("7 hari")}</Badge>
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t("Subscriber Aktif")}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-800 dark:text-white/90">
              {fmtNum(summary.activeSubscribers)}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              / {fmtNum(summary.totalSubscribers)} {t("total")}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            {t("{count} berhenti berlangganan · +{month} bulan ini", {
              count: summary.unsubscribedCount,
              month: summary.newLast30Days,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <FileText className="h-5 w-5" />
            </span>
            <Link
              href="/admin-ifa/posts"
              className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              {t("Kelola Artikel →")}
            </Link>
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t("Manajemen Blog Terkait")}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-800 dark:text-white/90">
              {fmtNum(blogStats.totalPosts)}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{t("artikel")}</span>
          </div>
          <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            {t("{pub} tayang · {draft} draf · {sched} terjadwal", {
              pub: blogStats.publishedPosts,
              draft: blogStats.draftPosts,
              sched: blogStats.scheduledPosts,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </span>
            {blogStats.pendingComments > 0 && (
              <Link href="/admin-ifa/comments">
                <Badge color="warning">
                  {blogStats.pendingComments} {t("komentar menunggu")}
                </Badge>
              </Link>
            )}
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t("Total Interaksi Blog")}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-800 dark:text-white/90">
              {fmtNum(blogStats.totalViews)}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{t("tayangan")}</span>
          </div>
          <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            {t("{likes} suka · {saves} simpan · {comments} komentar", {
              likes: blogStats.totalLikes,
              saves: blogStats.totalBookmarks,
              comments: blogStats.totalComments,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400">
              <MailCheck className="h-5 w-5" />
            </span>
            <Badge color={summary.smtpConfigured ? "success" : "warning"}>
              {summary.smtpConfigured ? t("SMTP Aktif") : t("SMTP Belum Diset")}
            </Badge>
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t("Distribusi Newsletter")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setActiveTab("blogs")}>
              <Send className="h-3.5 w-3.5" />
              {t("Kirim Broadcast")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setActiveTab("settings")}>
              <Settings2 className="h-3.5 w-3.5" />
              {t("Atur")}
            </Button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "subscribers", label: t("Daftar Subscriber ({count})", { count: summary.totalSubscribers }), icon: Users },
              { key: "blogs", label: t("Blog Terkait & Broadcast ({count})", { count: blogStats.totalPosts }), icon: FileText },
              { key: "settings", label: t("Pengaturan Langganan & Cookie"), icon: Settings2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-500 text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-1">
          <Button size="sm" variant="outline" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {t("Segarkan")}
          </Button>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={filteredByStatus.length === 0}>
            <Download className="h-3.5 w-3.5" />
            {t("Ekspor CSV")}
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t("Tambah Subscriber")}
          </Button>
        </div>
      </div>

      {/* TAB 1: SUBSCRIBERS DIRECTORY */}
      {activeTab === "subscribers" && (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
          <AdminTableToolbar
            state={subscriberTable}
            sortOptions={SUBSCRIBER_SORTS}
            placeholder={t("Cari email atau nama akun subscriber...")}
            extraFilter={
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  subscriberTable.setPage(1);
                }}
                aria-label={t("Filter status subscriber")}
                className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                <option value="all">{t("Semua Status")}</option>
                <option value="Active">{t("Aktif")}</option>
                <option value="Unsubscribed">{t("Berhenti")}</option>
              </select>
            }
          />

          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-200 bg-brand-50/70 px-5 py-3 dark:border-brand-500/20 dark:bg-brand-500/10">
              <span className="text-sm font-medium text-brand-700 dark:text-brand-300">
                {t("{count} subscriber dipilih", { count: selectedIds.size })}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => void handleBulk("activate")}>
                  <UserCheck className="h-3.5 w-3.5" />
                  {t("Aktifkan")}
                </Button>
                <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => void handleBulk("unsubscribe")}>
                  <UserMinus className="h-3.5 w-3.5" />
                  {t("Nonaktifkan")}
                </Button>
                <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => void handleBulk("delete")}>
                  <Trash2 className="h-3.5 w-3.5 text-error-500" />
                  {t("Hapus")}
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  <TableCell isHeader className="w-10 px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label={t("Pilih semua di halaman ini")}
                      className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                    />
                  </TableCell>
                  <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Subscriber")}
                  </TableCell>
                  <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Status")}
                  </TableCell>
                  <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Interaksi di Blog")}
                  </TableCell>
                  <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Tanggal Daftar")}
                  </TableCell>
                  <TableCell isHeader className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Aksi")}
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {subscriberTable.visibleItems.length === 0 ? (
                  <AdminTableEmptyRow
                    colSpan={6}
                    filtered={Boolean(subscriberTable.query || statusFilter !== "all")}
                  />
                ) : (
                  subscriberTable.visibleItems.map((item) => (
                    <TableRow key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-white/2">
                      <TableCell className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          aria-label={t("Pilih {email}", { email: item.email })}
                          className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                        />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {item.user?.picture ? (
                            <img
                              src={item.user.picture}
                              alt={item.user.name || item.email}
                              className="h-9 w-9 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                              {initials(item.user?.name || item.email)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                              {item.email}
                            </p>
                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                              {item.user?.name
                                ? t("Akun Google: {name}", { name: item.user.name })
                                : t("Langganan langsung via email")}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Badge color={item.status === "Active" ? "success" : "light"}>
                          {item.status === "Active" ? t("Aktif") : t("Berhenti")}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-300">
                          <span className="inline-flex items-center gap-1" title={t("Artikel disukai")}>
                            <Heart className="h-3.5 w-3.5 text-rose-500" />
                            {item.engagement.likes}
                          </span>
                          <span className="inline-flex items-center gap-1" title={t("Artikel disimpan")}>
                            <Bookmark className="h-3.5 w-3.5 text-blue-500" />
                            {item.engagement.bookmarks}
                          </span>
                          <span className="inline-flex items-center gap-1" title={t("Komentar")}>
                            <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                            {item.engagement.comments}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-300">
                        <div>{fmtDateTime(item.subscribedAt)}</div>
                        {item.unsubscribedAt && (
                          <div className="text-[11px] text-gray-400">
                            {t("Berhenti: {date}", { date: fmtDateTime(item.unsubscribedAt) })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                          >
                            {t("Detail")}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleToggleStatus(item)}
                            className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                          >
                            {item.status === "Active" ? t("Nonaktifkan") : t("Aktifkan")}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDelete(item)}
                            aria-label={t("Hapus {email}", { email: item.email })}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-error-50 hover:text-error-600 disabled:opacity-50 dark:hover:bg-error-500/15"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination state={subscriberTable} />
        </div>
      )}

      {/* TAB 2: RELATED BLOG MANAGEMENT & NEWSLETTER BROADCAST */}
      {activeTab === "blogs" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Related Blog Articles Performance & Quick Management */}
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-gray-800">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
                  {t("Daftar & Performa Blog Terkait")}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t("Total {total} artikel ({pub} tayang, {draft} draf, {sched} terjadwal).", {
                    total: blogStats.totalPosts,
                    pub: blogStats.publishedPosts,
                    draft: blogStats.draftPosts,
                    sched: blogStats.scheduledPosts,
                  })}
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/admin-ifa/posts"
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  {t("Semua Artikel")}
                </Link>
                <Link
                  href="/admin-ifa/posts/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Tulis Artikel")}
                </Link>
              </div>
            </div>

            <AdminTableToolbar
              state={postTable}
              sortOptions={POST_SORTS}
              placeholder={t("Cari judul atau slug artikel...")}
            />

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                  <TableRow>
                    <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t("Artikel")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t("Metrik")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t("Aksi")}
                    </TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {postTable.visibleItems.length === 0 ? (
                    <AdminTableEmptyRow colSpan={3} filtered={Boolean(postTable.query)} />
                  ) : (
                    postTable.visibleItems.map((post) => {
                      const isScheduled =
                        !post.published && post.scheduledAt && new Date(post.scheduledAt) > new Date();
                      return (
                        <TableRow key={post.id} className="hover:bg-gray-50/70 dark:hover:bg-white/2">
                          <TableCell className="px-4 py-3">
                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                                  {post.title}
                                </span>
                                <Badge color={post.published ? "success" : isScheduled ? "info" : "warning"}>
                                  {post.published ? t("Published") : isScheduled ? t("Scheduled") : t("Draft")}
                                </Badge>
                              </div>
                              <span className="text-xs text-gray-400">/{post.slug}</span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-300">
                              <span className="inline-flex items-center gap-1">
                                <Eye className="h-3.5 w-3.5 text-gray-400" />
                                {fmtNum(post.viewCount)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Heart className="h-3.5 w-3.5 text-rose-500" />
                                {fmtNum(post.likeCount)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Bookmark className="h-3.5 w-3.5 text-blue-500" />
                                {fmtNum(post.bookmarkCount)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                                {fmtNum(post.commentCount)}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {post.published && (
                                <button
                                  type="button"
                                  onClick={() => prepareBroadcastForPost(post)}
                                  title={t("Kirim notifikasi artikel ke subscriber")}
                                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                                >
                                  <Send className="h-3 w-3" />
                                  {t("Broadcast")}
                                </button>
                              )}
                              <Link
                                href={`/admin-ifa/posts/${encodeURIComponent(post.slug)}/edit`}
                                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                                title={t("Edit artikel")}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Link>
                              {post.published && (
                                <Link
                                  href={`/blogs/${encodeURIComponent(post.slug)}`}
                                  target="_blank"
                                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                                  title={t("Lihat artikel")}
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
            <AdminTablePagination state={postTable} />
          </div>

          {/* Broadcast Newsletter Composer */}
          <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
                  {t("Kirim Newsletter ke Subscriber")}
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t("Kirim artikel terbaru atau rangkuman ke {count} subscriber aktif.", {
                    count: summary.activeSubscribers,
                  })}
                </p>
              </div>
              <Badge color={summary.smtpConfigured ? "success" : "warning"}>
                {summary.smtpConfigured ? t("Siap Kirim") : t("SMTP Off")}
              </Badge>
            </div>

            {!summary.smtpConfigured && (
              <Alert
                variant="warning"
                title={t("SMTP belum dikonfigurasi")}
                message={t(
                  "Atur SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, dan SMTP_FROM di environment backend untuk mengaktifkan pengiriman email.",
                )}
              />
            )}

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
              <button
                type="button"
                onClick={() => setBroadcastMode("post")}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  broadcastMode === "post"
                    ? "bg-white text-gray-800 shadow-xs dark:bg-gray-900 dark:text-white"
                    : "text-gray-600 dark:text-gray-400"
                }`}
              >
                {t("Bagikan Artikel")}
              </button>
              <button
                type="button"
                onClick={() => setBroadcastMode("custom")}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  broadcastMode === "custom"
                    ? "bg-white text-gray-800 shadow-xs dark:bg-gray-900 dark:text-white"
                    : "text-gray-600 dark:text-gray-400"
                }`}
              >
                {t("Pesan Kustom")}
              </button>
            </div>

            {broadcastMode === "post" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
                  {t("Pilih Artikel Terpublikasi")}
                </label>
                <select
                  value={selectedPostSlug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setSelectedPostSlug(slug);
                    const picked = publishedPosts.find((p) => p.slug === slug);
                    if (picked) {
                      setBroadcastSubject(t("Artikel Baru: {title}", { title: picked.title }));
                      setBroadcastBody(picked.summary);
                    }
                  }}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  {publishedPosts.length === 0 ? (
                    <option value="">{t("Belum ada artikel yang terbit")}</option>
                  ) : (
                    publishedPosts.map((post) => (
                      <option key={post.slug} value={post.slug}>
                        {post.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
                {t("Subjek Email")}
              </label>
              <input
                type="text"
                value={broadcastSubject}
                onChange={(e) => setBroadcastSubject(e.target.value)}
                placeholder={t("Contoh: Artikel Baru — Keamanan Jaringan Modern")}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
                {t("Ringkasan / Isi Pesan")}
              </label>
              <textarea
                rows={4}
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder={t("Tulis ringkasan artikel atau pesan untuk subscriber...")}
                className="w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50/80 p-3 dark:border-gray-800 dark:bg-white/2">
              <label className="mb-1.5 block text-xs font-medium text-gray-600 dark:text-gray-400">
                {t("Kirim Uji Coba ke Satu Email (Opsional)")}
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="h-9 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={sendingBroadcast || !testEmail.trim() || !summary.smtpConfigured}
                  onClick={() => void sendBroadcast(true)}
                >
                  {t("Uji Kirim")}
                </Button>
              </div>
            </div>

            <Button
              size="md"
              loading={sendingBroadcast}
              disabled={
                !summary.smtpConfigured ||
                summary.activeSubscribers === 0 ||
                (broadcastMode === "post" && !selectedPostSlug)
              }
              onClick={() => void sendBroadcast(false)}
            >
              <Send className="h-4 w-4" />
              {t("Kirim ke {count} Subscriber Aktif", { count: summary.activeSubscribers })}
            </Button>
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS (NEWSLETTER + COOKIE POPUP) */}
      {activeTab === "settings" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <BlogNewsletterSettingsCard initial={initialNewsletter} />
          <CookieConsentSettingsCard initial={initialCookieConsent} />
        </div>
      )}

      {/* ADD SUBSCRIBER MODAL */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-subscriber-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between">
              <h3 id="add-subscriber-title" className="text-base font-semibold text-gray-800 dark:text-white/90">
                {t("Tambah Subscriber Blog")}
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
                aria-label={t("Tutup")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubscriber} className="mt-4 flex flex-col gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
                  {t("Alamat Email")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="pembaca@example.com"
                    className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={sendWelcomeOnAdd}
                  onChange={(e) => setSendWelcomeOnAdd(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-brand-600"
                />
                <span>{t("Kirim email konfirmasi selamat datang")}</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => setAddOpen(false)}>
                  {t("Batal")}
                </Button>
                <Button type="submit" size="sm" loading={adding}>
                  <CheckCircle2 className="h-4 w-4" />
                  {t("Simpan Subscriber")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUBSCRIBER DETAIL MODAL */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-subscriber-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="detail-subscriber-title" className="text-base font-semibold text-gray-800 dark:text-white/90">
                  {t("Detail Subscriber")}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">{detailItem.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
                aria-label={t("Tutup")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-4 text-xs dark:border-gray-800 dark:bg-white/2">
              <div>
                <p className="text-gray-400">{t("Status")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {detailItem.status === "Active" ? t("Aktif") : t("Berhenti")}
                </p>
              </div>
              <div>
                <p className="text-gray-400">{t("Akun Google Terhubung")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {detailItem.user?.name || t("Tidak terhubung")}
                </p>
              </div>
              <div>
                <p className="text-gray-400">{t("Terdaftar sejak")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {fmtDateTime(detailItem.subscribedAt)}
                </p>
              </div>
              <div>
                <p className="text-gray-400">{t("Login terakhir di situs")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {detailItem.user?.lastLoginAt ? fmtDateTime(detailItem.user.lastLoginAt) : "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-400">{t("Interaksi Blog")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {t("{likes} suka · {saves} simpan · {comments} komentar", {
                    likes: detailItem.engagement.likes,
                    saves: detailItem.engagement.bookmarks,
                    comments: detailItem.engagement.comments,
                  })}
                </p>
              </div>
              <div>
                <p className="text-gray-400">{t("Berhenti berlangganan")}</p>
                <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
                  {fmtDateTime(detailItem.unsubscribedAt)}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setDetailItem(null)}>
                {t("Tutup")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
