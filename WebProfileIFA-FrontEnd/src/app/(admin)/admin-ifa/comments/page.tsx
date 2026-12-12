"use client";

import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";

import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { DropdownItem } from "@/components/ui/dropdown/DropdownItem";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  CornerUpLeft,
  Eye,
  MessageSquare,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type CommentStatus = "Pending" | "Approved" | "Spam";

type AdminComment = {
  id: string;
  authorName: string | null;
  authorEmail: string;
  authorPicture: string | null;
  content: string;
  status: CommentStatus;
  createdAt: string;
  post: { title: string; slug: string };
};

const STATUS_OPTIONS = [msg("Semua Status"), "Pending", "Approved", "Spam"] as const;
const SORT_OPTIONS = [
  { value: "newest", label: msg("Terbaru dulu") },
  { value: "oldest", label: msg("Terlama dulu") },
] as const;

function statusColor(status: CommentStatus) {
  if (status === "Approved") return "success" as const;
  if (status === "Spam") return "error" as const;
  return "warning" as const;
}

function initials(name: string | null) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function formatDateTime(locale: Locale, value: string) {
  return new Date(value).toLocaleString(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminCommentsPage() {
  const t = useT();
  const locale = useLocale();
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>("Semua Status");
  const [postFilter, setPostFilter] = useState("Semua Post");
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]["value"]>("newest");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyContent, setReplyContent] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/comments");
      if (!res.ok) throw new Error();
      setComments(await res.json());
    } catch {
      setError(t("Gagal memuat komentar."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(
    () => ({
      total: comments.length,
      pending: comments.filter((c) => c.status === "Pending").length,
      approved: comments.filter((c) => c.status === "Approved").length,
      spam: comments.filter((c) => c.status === "Spam").length,
    }),
    [comments],
  );

  const postOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of comments) seen.set(c.post.slug, c.post.title);
    return Array.from(seen, ([slug, title]) => ({ slug, title }));
  }, [comments]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = comments.filter((c) => {
      if (statusFilter !== "Semua Status" && c.status !== statusFilter) return false;
      if (postFilter !== "Semua Post" && c.post.slug !== postFilter) return false;
      if (
        query &&
        !c.content.toLowerCase().includes(query) &&
        !(c.authorName || "").toLowerCase().includes(query) &&
        !c.authorEmail.toLowerCase().includes(query)
      )
        return false;
      return true;
    });
    list = [...list].sort((a, b) =>
      sort === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt),
    );
    return list;
  }, [comments, search, statusFilter, postFilter, sort]);

  const recentComments = useMemo(
    () => [...comments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    [comments],
  );

  const detailComment = comments.find((c) => c.id === detailId) ?? null;

  const allFilteredSelected = filtered.length > 0 && filtered.every((c) => selectedIds.has(c.id));
  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filtered.forEach((c) => next.delete(c.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filtered.forEach((c) => next.add(c.id));
        return next;
      });
    }
  };
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateStatus = async (id: string, status: CommentStatus) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/comments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      window.alert(t("Gagal memproses komentar."));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (comment: AdminComment) => {
    if (
      !window.confirm(
        t('Hapus komentar dari "{v}"?', { v: comment.authorName || comment.authorEmail }),
      )
    )
      return;
    setBusyId(comment.id);
    try {
      const res = await fetch(`/api/admin/comments/${encodeURIComponent(comment.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      if (detailId === comment.id) setDetailId(null);
      await load();
    } catch {
      window.alert(t("Gagal menghapus komentar."));
    } finally {
      setBusyId(null);
    }
  };

  const bulkAction = async (action: "Approved" | "Spam" | "delete") => {
    if (selectedIds.size === 0) return;
    setBulkOpen(false);
    setBulkBusy(true);
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(
        ids.map((id) =>
          action === "delete"
            ? fetch(`/api/admin/comments/${encodeURIComponent(id)}`, { method: "DELETE" })
            : fetch(`/api/admin/comments/${encodeURIComponent(id)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: action }),
              }),
        ),
      );
      setSelectedIds(new Set());
      await load();
    } catch {
      window.alert(t("Sebagian aksi massal gagal diproses."));
    } finally {
      setBulkBusy(false);
    }
  };

  const submitReply = async () => {
    if (!detailComment || !replyContent.trim()) return;
    setReplySubmitting(true);
    try {
      const res = await fetch(`/api/admin/comments/${encodeURIComponent(detailComment.id)}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyContent }),
      });
      if (!res.ok) throw new Error();
      setReplyContent("");
      setReplyOpen(false);
      await load();
    } catch {
      window.alert(t("Gagal mengirim balasan."));
    } finally {
      setReplySubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Comments")}</>} />
      <div className="flex flex-wrap items-center justify-end gap-4">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setStatusFilter(t("Spam"))}
            startIcon={<ShieldAlert className="h-4 w-4" />}
          >
            {t("Filter Spam")}
          </Button>
          <div className="relative">
            <Button
              size="sm"
              disabled={selectedIds.size === 0}
              loading={bulkBusy}
              onClick={() => setBulkOpen((v) => !v)}
              endIcon={<ChevronDown className="h-4 w-4" />}
            >
              {t("Moderasi Massal")} {selectedIds.size > 0 ? `(${selectedIds.size})` : ""}
            </Button>
            <Dropdown isOpen={bulkOpen} onClose={() => setBulkOpen(false)} className="w-48 p-1.5">
              <DropdownItem onClick={() => bulkAction("Approved")}>
                {t("Setujui semua")}
              </DropdownItem>
              <DropdownItem onClick={() => bulkAction("Spam")}>
                {t("Tandai sebagai Spam")}
              </DropdownItem>
              <DropdownItem
                onClick={() => bulkAction("delete")}
                className="text-error-500 hover:text-error-600!"
              >
                {t("Hapus semua")}
              </DropdownItem>
            </Dropdown>
          </div>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[
          { label: t("Total Komentar"), value: stats.total, icon: MessageSquare, tone: "brand" },
          { label: t("Menunggu Moderasi"), value: stats.pending, icon: Clock, tone: "warning" },
          { label: t("Disetujui"), value: stats.approved, icon: CheckCircle2, tone: "success" },
          { label: t("Spam / Diblokir"), value: stats.spam, icon: ShieldAlert, tone: "error" },
        ].map((card) => (
          <div
            key={card.label}
            className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full ${
                card.tone === "brand"
                  ? "bg-brand-50 text-brand-500 dark:bg-brand-500/10"
                  : card.tone === "warning"
                    ? "bg-warning-50 text-warning-500 dark:bg-warning-500/10"
                    : card.tone === "success"
                      ? "bg-success-50 text-success-500 dark:bg-success-500/10"
                      : "bg-error-50 text-error-500 dark:bg-error-500/10"
              }`}
            >
              <card.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t(card.label)}</p>
              <p className="text-xl font-bold text-gray-800 dark:text-white/90">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
            {t("Manajemen Komentar")}
          </h3>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-48">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Cari komentar...")}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
            <select
              value={postFilter}
              onChange={(e) => setPostFilter(e.target.value)}
              className="h-11 max-w-48 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="Semua Post">{t("Semua Post")}</option>
              {postOptions.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {t(s.label)}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="w-8 py-2 pr-2">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-gray-300 text-brand-500 dark:border-gray-700 dark:bg-gray-900"
                    />
                  </th>
                  <th className="py-2 pr-3 font-medium">{t("Komentar")}</th>
                  <th className="py-2 pr-3 font-medium">{t("Post")}</th>
                  <th className="py-2 pr-3 font-medium">{t("Penulis")}</th>
                  <th className="py-2 pr-3 font-medium">{t("Tanggal")}</th>
                  <th className="py-2 pr-3 font-medium">{t("Status")}</th>
                  <th className="py-2 pr-3 font-medium">
                    <span className="sr-only">{t("Aksi")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-400">
                      {t("Tidak ada komentar.")}
                    </td>
                  </tr>
                )}
                {filtered.map((comment) => (
                  <tr
                    key={comment.id}
                    onClick={() => {
                      setDetailId(comment.id);
                      setReplyOpen(false);
                    }}
                    className={`cursor-pointer ${
                      detailId === comment.id
                        ? "bg-gray-50 dark:bg-white/5"
                        : "hover:bg-gray-50 dark:hover:bg-white/3"
                    }`}
                  >
                    <td className="py-3 pr-2" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(comment.id)}
                        onChange={() => toggleSelect(comment.id)}
                        className="h-4 w-4 rounded border-gray-300 text-brand-500 dark:border-gray-700 dark:bg-gray-900"
                      />
                    </td>
                    <td className="max-w-56 py-3 pr-3">
                      <p className="line-clamp-2 text-gray-700 dark:text-gray-300">
                        {comment.content}
                      </p>
                    </td>
                    <td className="max-w-36 py-3 pr-3" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/blogs/${comment.post.slug}`}
                        target="_blank"
                        className="line-clamp-1 text-brand-500 hover:underline"
                      >
                        {comment.post.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-300">
                      {comment.authorName || comment.authorEmail}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-gray-500 dark:text-gray-400">
                      {formatDateTime(locale, comment.createdAt)}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge size="sm" color={statusColor(comment.status)}>
                        {t(comment.status)}
                      </Badge>
                    </td>
                    <td className="py-3 pr-1" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title={t("Lihat detail")}
                          onClick={() => {
                            setDetailId(comment.id);
                            setReplyOpen(false);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          title={t("Balas")}
                          onClick={() => {
                            setDetailId(comment.id);
                            setReplyOpen(true);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        >
                          <CornerUpLeft className="size-4" />
                        </button>
                        <button
                          type="button"
                          title={t("Hapus")}
                          disabled={busyId === comment.id}
                          onClick={() => remove(comment)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Detail Komentar")}
            </h3>
            {!detailComment ? (
              <p className="text-sm text-gray-400">
                {t("Pilih komentar untuk melihat detailnya.")}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  {detailComment.authorPicture ? (
                    // eslint-disable-next-line @next/next/no-img-element -- external Google avatar
                    <img
                      src={detailComment.authorPicture}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-500 dark:bg-brand-500/10">
                      {initials(detailComment.authorName)}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                      {detailComment.authorName || t("Pengguna")}
                    </p>
                    <p className="text-xs text-gray-400">{detailComment.authorEmail}</p>
                  </div>
                </div>

                <dl className="flex flex-col gap-1.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-gray-400">{t("Post Terkait")}</dt>
                    <dd>
                      <Link
                        href={`/blogs/${detailComment.post.slug}`}
                        target="_blank"
                        className="text-brand-500 hover:underline"
                      >
                        {detailComment.post.title}
                      </Link>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-gray-400">{t("Tanggal")}</dt>
                    <dd className="text-gray-700 dark:text-gray-300">
                      {formatDateTime(locale, detailComment.createdAt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-gray-400">{t("Status")}</dt>
                    <dd>
                      <Badge size="sm" color={statusColor(detailComment.status)}>
                        {t(detailComment.status)}
                      </Badge>
                    </dd>
                  </div>
                </dl>

                <div>
                  <p className="mb-1 text-xs text-gray-400">{t("Pesan")}</p>
                  <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
                    {detailComment.content}
                  </p>
                </div>

                {detailComment.status === "Approved" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busyId === detailComment.id}
                    onClick={() => updateStatus(detailComment.id, "Pending")}
                  >
                    {t("Ubah ke Pending")}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    loading={busyId === detailComment.id}
                    onClick={() => updateStatus(detailComment.id, "Approved")}
                  >
                    {t("Setujui Komentar")}
                  </Button>
                )}

                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setReplyOpen((v) => !v)}>
                    <CornerUpLeft className="mr-1.5 h-4 w-4" />
                    {t("Reply")}
                  </Button>
                  {detailComment.status === "Spam" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busyId === detailComment.id}
                      onClick={() => updateStatus(detailComment.id, "Pending")}
                    >
                      {t("Bukan Spam")}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="danger"
                      loading={busyId === detailComment.id}
                      onClick={() => updateStatus(detailComment.id, "Spam")}
                    >
                      {t("Tandai sebagai Spam")}
                    </Button>
                  )}
                </div>

                {replyOpen && (
                  <div className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                    <textarea
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder={t("Tulis balasan sebagai admin…")}
                      rows={3}
                      maxLength={2000}
                      className="w-full rounded-lg border border-gray-300 bg-transparent p-2.5 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    />
                    <Button
                      size="sm"
                      loading={replySubmitting}
                      disabled={!replyContent.trim()}
                      onClick={submitReply}
                    >
                      {t("Kirim Balasan")}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Aturan Moderasi")}
            </h3>
            <ul className="flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300">
              <li>{t("Periksa komentar yang mencurigakan sebelum menyetujui")}</li>
              <li>{t("Setujui komentar yang relevan dan sopan")}</li>
              <li>{t("Tandai sebagai spam komentar yang tidak pantas")}</li>
              <li>{t("Balas komentar untuk meningkatkan engagement")}</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Komentar Terbaru")}
            </h3>
            <ul className="flex flex-col gap-3">
              {recentComments.length === 0 && (
                <p className="text-sm text-gray-400">{t("Belum ada komentar.")}</p>
              )}
              {recentComments.map((comment) => (
                <li key={comment.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailId(comment.id);
                      setReplyOpen(false);
                    }}
                    className="flex w-full items-start gap-2 text-left"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-500 dark:bg-brand-500/10">
                      {initials(comment.authorName)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                        {comment.authorName || comment.authorEmail}
                      </p>
                      <p className="line-clamp-1 text-xs text-gray-500 dark:text-gray-400">
                        {comment.content}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
