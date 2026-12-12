"use client";

import type { ApiComment } from "@/utils/api";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { type Locale, intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";

const MAX_INLINE_REPLIES = 2;

function formatDate(value: string, locale: Locale) {
  return new Date(value).toLocaleDateString(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function initials(name: string | null) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Avatar({ picture, name }: { picture: string | null; name: string | null }) {
  if (picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- external Google avatar, not worth next/image's remote-host config for a small comment avatar
      <img src={picture} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {initials(name)}
    </div>
  );
}

function PendingModerationNotice() {
  const t = useT();
  return (
    <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-foreground/90">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p>
        {t(
          "Terima kasih, komentar kamu berhasil dikirim! Admin akan meninjau dulu sebelum tampil di halaman ini — biasanya nggak lama, jadi cek lagi nanti ya.",
        )}
      </p>
    </div>
  );
}

function LoginToReplyLink() {
  const t = useT();
  const pathname = usePathname();
  return (
    <a
      href={`/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/")}`}
      className="text-xs font-medium text-primary hover:underline"
    >
      {t("Login untuk membalas")}
    </a>
  );
}

function ReplyForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (content: string) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useT();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(content);
      setContent("");
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal mengirim balasan."));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mt-2">
        <PendingModerationNotice />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-2">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={t("Tulis balasan…")}
        rows={2}
        maxLength={2000}
        required
        autoFocus
        className="w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent"
        >
          {t("Batal")}
        </button>
        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          {submitting ? t("Mengirim…") : t("Balas")}
        </button>
      </div>
    </form>
  );
}

function CommentBody({
  comment,
  loggedIn,
  onReply,
}: {
  comment: ApiComment;
  loggedIn: boolean;
  onReply: (content: string) => Promise<void>;
}) {
  const t = useT();
  const locale = useLocale();
  const [replying, setReplying] = useState(false);

  return (
    <div className="flex-1">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-foreground">
          {comment.authorName || t("Pengguna")}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatDate(comment.createdAt, locale)}
        </span>
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">{comment.content}</p>
      <div className="mt-1">
        {loggedIn ? (
          !replying && (
            <button
              type="button"
              onClick={() => setReplying(true)}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {t("Balas")}
            </button>
          )
        ) : (
          <LoginToReplyLink />
        )}
      </div>
      {replying && (
        <ReplyForm
          onCancel={() => setReplying(false)}
          onSubmit={async (content) => {
            await onReply(content);
          }}
        />
      )}
    </div>
  );
}

function RepliesPopup({
  open,
  onOpenChange,
  parentName,
  replies,
  loggedIn,
  onReply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentName: string;
  replies: ApiComment[];
  loggedIn: boolean;
  onReply: (content: string) => Promise<void>;
}) {
  const t = useT();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-background p-6 shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-sm font-semibold text-foreground">
              {t("Semua balasan untuk {name}", { name: parentName })}
            </Dialog.Title>
            <Dialog.Close
              className="rounded-full p-1.5 text-muted-foreground hover:bg-accent"
              aria-label={t("Tutup")}
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <div className="flex max-h-96 flex-col gap-5 overflow-y-auto">
            {replies.map((reply) => (
              <div key={reply.id} className="flex gap-3">
                <Avatar picture={reply.authorPicture} name={reply.authorName} />
                <CommentBody comment={reply} loggedIn={loggedIn} onReply={onReply} />
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function CommentSection({
  postId,
  initialComments,
  loggedIn,
}: {
  postId?: string;
  initialComments: ApiComment[];
  loggedIn: boolean;
}) {
  const t = useT();
  const pathname = usePathname();
  const comments = initialComments;
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [openPopupFor, setOpenPopupFor] = useState<string | null>(null);

  const submitComment = async (body: { content: string; parentId?: string }) => {
    if (!postId) return;
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, ...body }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(t(data?.message || "Gagal mengirim komentar."));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitComment({ content });
      setContent("");
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal mengirim komentar."));
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount = comments.reduce((sum, c) => sum + 1 + (c.replies?.length ?? 0), 0);

  return (
    <section className="mt-16 border-t border-border pt-10">
      <h2 className="mb-6 font-heading text-xl font-bold text-foreground">
        {t("Komentar ({count})", { count: totalCount })}
      </h2>

      {loggedIn ? (
        <form onSubmit={handleSubmit} className="mb-8 flex flex-col gap-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("Tulis komentar…")}
            rows={3}
            maxLength={2000}
            required
            className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          {submitted && <PendingModerationNotice />}
          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="self-end rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity disabled:opacity-50"
          >
            {submitting ? t("Mengirim…") : t("Kirim Komentar")}
          </button>
        </form>
      ) : (
        <a
          href={`/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/")}`}
          className="mb-8 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        >
          {t("Login dengan Google untuk berkomentar")}
        </a>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("Belum ada komentar. Jadilah yang pertama!")}
        </p>
      ) : (
        <ul className="flex flex-col gap-6">
          {comments.map((comment) => {
            const replies = comment.replies ?? [];
            const inlineReplies = replies.slice(0, MAX_INLINE_REPLIES);
            const hiddenCount = replies.length - inlineReplies.length;

            return (
              <li key={comment.id} className="flex flex-col gap-4">
                <div className="flex gap-3">
                  <Avatar picture={comment.authorPicture} name={comment.authorName} />
                  <CommentBody
                    comment={comment}
                    loggedIn={loggedIn}
                    onReply={(replyContent) =>
                      submitComment({ content: replyContent, parentId: comment.id })
                    }
                  />
                </div>

                {inlineReplies.length > 0 && (
                  <ul className="ml-12 flex flex-col gap-4 border-l border-border pl-4">
                    {inlineReplies.map((reply) => (
                      <li key={reply.id} className="flex gap-3">
                        <Avatar picture={reply.authorPicture} name={reply.authorName} />
                        <CommentBody
                          comment={reply}
                          loggedIn={loggedIn}
                          onReply={(replyContent) =>
                            submitComment({ content: replyContent, parentId: comment.id })
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}

                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOpenPopupFor(comment.id)}
                    className="ml-12 self-start text-xs font-medium text-primary hover:underline"
                  >
                    {t("Lihat semua {n} balasan", { n: replies.length })}
                  </button>
                )}

                {replies.length > 0 && (
                  <RepliesPopup
                    open={openPopupFor === comment.id}
                    onOpenChange={(open) => setOpenPopupFor(open ? comment.id : null)}
                    parentName={comment.authorName || "komentar ini"}
                    replies={replies}
                    loggedIn={loggedIn}
                    onReply={(replyContent) =>
                      submitComment({ content: replyContent, parentId: comment.id })
                    }
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
