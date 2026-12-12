"use client";

import { Laptop, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "../../../_components/ui/button";
import { accountFetch, errorMessage } from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import type { ActiveSession } from "../types";
import { useT } from "@/i18n/client";

export type SessionView = ActiveSession & { createdLabel: string; lastSeenLabel: string };

export function SessionsList({ sessions }: { sessions: SessionView[] }) {
  const t = useT();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const others = sessions.filter((session) => !session.current);

  const act = async (id: string, action: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(done);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t("{count} sesi aktif. Keluarkan perangkat yang tidak kamu kenali.", {
            count: sessions.length,
          })}
        </p>
        <button
          type="button"
          disabled={others.length === 0 || busyId !== null}
          onClick={() => {
            if (
              !window.confirm(t("Keluar dari semua sesi lain? Perangkat lain harus login ulang."))
            )
              return;
            void act(
              "all",
              () => accountFetch("/api/user-account/sessions/revoke-others", { method: "POST" }),
              "Semua sesi lain sudah dikeluarkan.",
            );
          }}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          {busyId === "all" ? t("Memproses…") : t("Keluar dari semua sesi lain")}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {notice && !error && <p className="text-sm text-emerald-600">{notice}</p>}

      <ul className="divide-y divide-border rounded-2xl border border-border bg-background shadow-sm">
        {sessions.map((session) => {
          const Icon = session.device === "mobile" ? Smartphone : Laptop;
          return (
            <li key={session.id} className="flex items-center gap-4 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted">
                <Icon className="h-5 w-5 text-foreground" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                  {session.browser} · {session.os}
                  {session.current && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                      {t("Perangkat ini")}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {session.ipAddress ? `${t("IP")} ${session.ipAddress} · ` : ""}
                  {t("Login {time}", { time: session.createdLabel })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("Aktif terakhir {time}", { time: session.lastSeenLabel })}
                </p>
              </div>
              {!session.current && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void act(
                      session.id,
                      () =>
                        accountFetch(`/api/user-account/sessions/${session.id}`, {
                          method: "DELETE",
                        }),
                      "Sesi dikeluarkan.",
                    )
                  }
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  {busyId === session.id ? t("Memproses…") : t("Keluarkan")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
