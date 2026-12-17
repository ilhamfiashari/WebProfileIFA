"use client";

import { useT } from "@/i18n/client";
import type { CapstoneCandidate, KanbanTeamMember } from "@/lib/thesis-kanban-types";
import { Crown, Loader2, Mail, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface CapstoneTeamModalProps {
  open: boolean;
  isOwner: boolean;
  teamMembers: KanbanTeamMember[];
  onClose: () => void;
  onTeamChanged: () => Promise<void>;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function CapstoneTeamModal({
  open,
  isOwner,
  teamMembers,
  onClose,
  onTeamChanged,
}: CapstoneTeamModalProps) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<CapstoneCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );

  const loadCandidates = useCallback(async (searchTerm: string) => {
    setLoadingCandidates(true);
    try {
      const qs = searchTerm.trim() ? `?q=${encodeURIComponent(searchTerm.trim())}` : "";
      const res = await fetch(`/api/thesis-kanban/capstone-candidates${qs}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const list = (await res.json()) as CapstoneCandidate[];
        setCandidates(list);
      }
    } catch {
      // ignore search error
    } finally {
      setLoadingCandidates(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !isOwner) return;
    const timer = window.setTimeout(() => {
      void loadCandidates(query);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [open, isOwner, query, loadCandidates]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const inviteByStudent = async (candidate: CapstoneCandidate) => {
    setBusyKey(candidate.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/thesis-kanban/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: candidate.id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || t("Gagal mengundang rekan tim."));
      }
      setFeedback({
        tone: "success",
        text: t("{name} berhasil diundang ke papan Capstone.", { name: candidate.name }),
      });
      await onTeamChanged();
      await loadCandidates(query);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : t("Gagal mengundang rekan tim."),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const inviteByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = emailInput.trim().toLowerCase();
    if (!email) return;
    setBusyKey("email");
    setFeedback(null);
    try {
      const res = await fetch("/api/thesis-kanban/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: nameInput.trim() || undefined }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || t("Gagal mengundang anggota via email."));
      }
      setEmailInput("");
      setNameInput("");
      setFeedback({
        tone: "success",
        text: t("Undangan untuk {email} berhasil ditambahkan.", { email }),
      });
      await onTeamChanged();
      await loadCandidates(query);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : t("Gagal mengundang anggota via email."),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const removeMember = async (member: KanbanTeamMember) => {
    setBusyKey(member.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/thesis-kanban/team/${encodeURIComponent(member.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || t("Gagal menghapus anggota tim."));
      }
      setFeedback({
        tone: "success",
        text: t("{name} telah dikeluarkan dari papan Capstone.", { name: member.name }),
      });
      await onTeamChanged();
      await loadCandidates(query);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : t("Gagal menghapus anggota tim."),
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label={t("Tutup modal tim Capstone")}
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-xs"
      />
      <dialog
        open
        aria-modal="true"
        aria-label={t("Kelola Tim Capstone")}
        className="relative z-10 m-0 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-0 text-inherit shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {t("Tim Kolaborasi Capstone")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Undang rekan satu tim Capstone agar bisa mengelola papan tugas bersama.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
            aria-label={t("Tutup")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {feedback && (
            <output
              className={`block rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.tone === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              }`}
            >
              {feedback.text}
            </output>
          )}

          {/* Current Board Members */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {t("Anggota Papan Saat Ini")} ({teamMembers.length})
            </h3>
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
              {teamMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                        member.role === "owner" ? "bg-blue-600" : "bg-indigo-500"
                      }`}
                    >
                      {getInitials(member.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {member.name}
                        {member.role === "owner" && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            <Crown className="h-2.5 w-2.5" />
                            {t("Ketua")}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {member.nim ? `${member.nim} · ` : ""}
                        {member.email}
                      </p>
                    </div>
                  </div>
                  {isOwner && member.role === "member" && (
                    <button
                      type="button"
                      disabled={busyKey === member.id}
                      onClick={() => void removeMember(member)}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40"
                      title={t("Keluarkan dari tim")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {isOwner && (
            <>
              {/* Search Registered Capstone Teammates */}
              <div>
                <label
                  htmlFor="capstone-candidate-search"
                  className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  {t("Cari Mahasiswa Capstone Terdaftar")}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="capstone-candidate-search"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("Ketik nama, NIM, atau email rekan tim...")}
                    className="w-full rounded-xl border border-gray-200 bg-transparent py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-gray-700"
                  />
                </div>

                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-gray-200 p-2 dark:border-gray-800">
                  {loadingCandidates ? (
                    <div className="flex items-center justify-center gap-2 py-5 text-xs text-gray-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("Mencari mahasiswa...")}
                    </div>
                  ) : candidates.length === 0 ? (
                    <p className="py-5 text-center text-xs text-gray-500">
                      {t("Tidak ada kandidat mahasiswa Capstone lain yang ditemukan.")}
                    </p>
                  ) : (
                    candidates.map((cand) => (
                      <div
                        key={cand.id}
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-900"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                            {cand.name}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {cand.nim} · {cand.scheme}
                            {cand.email ? ` · ${cand.email}` : ` · (${t("belum ada email")})`}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!cand.email || busyKey === cand.id}
                          onClick={() => void inviteByStudent(cand)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {busyKey === cand.id ? "..." : t("Undang")}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Invite by Email */}
              <form
                onSubmit={inviteByEmail}
                className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-900/40"
              >
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  <Mail className="h-3.5 w-3.5" />
                  {t("Atau Undang via Email Akun Mahasiswa")}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="rekan@student.itera.ac.id"
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950"
                  />
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={t("Nama rekan (opsional)")}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950"
                  />
                </div>
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="submit"
                    disabled={!emailInput.trim() || busyKey === "email"}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {busyKey === "email" ? t("Mengundang...") : t("Kirim Undangan")}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
