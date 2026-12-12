"use client";

import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { Laptop, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch, errorMessage } from "../../_lib/admin-fetch";
import type { AdminSessionItem } from "./types";

export type SessionView = AdminSessionItem & { createdLabel: string; lastSeenLabel: string };

export function ActiveSessionsList({ sessions }: { sessions: SessionView[] }) {
  const t = useT();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const others = sessions.filter((session) => !session.current);

  const act = async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    setError("");
    try {
      await action();
      router.refresh();
    } catch (caught) {
      setError(t(errorMessage(caught)));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-gray-200 dark:divide-gray-800">
        {sessions.map((session) => {
          const Icon = session.device === "mobile" ? Smartphone : Laptop;
          return (
            <li key={session.id} className="flex items-center gap-3 py-3">
              <Icon className="h-6 w-6 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {t("{browser} on {os}", { browser: session.browser, os: session.os })}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {session.ipAddress ? `${session.ipAddress} · ` : ""}
                  {session.current
                    ? t("Signed in {createdLabel}", { createdLabel: session.createdLabel })
                    : t("Last active {lastSeenLabel}", { lastSeenLabel: session.lastSeenLabel })}
                </p>
              </div>
              {session.current ? (
                <span className="rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-medium text-success-600 dark:bg-success-500/15 dark:text-success-500">
                  {t("Active now")}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void act(session.id, () =>
                      adminFetch(`/api/admin/security/sessions/${session.id}`, {
                        method: "DELETE",
                      }),
                    )
                  }
                  className="text-xs font-medium text-error-600 hover:underline disabled:opacity-50"
                >
                  {busyId === session.id ? t("Signing out…") : t("Sign out")}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="text-xs text-error-600">
          {error}
        </p>
      )}

      {others.length > 0 && (
        <div>
          <Button
            size="sm"
            variant="outline"
            loading={busyId === "all"}
            disabled={busyId !== null}
            onClick={() => {
              if (!window.confirm(t("Sign out from all other sessions?"))) return;
              void act("all", () =>
                adminFetch("/api/admin/security/sessions/revoke-others", { method: "POST" }),
              );
            }}
          >
            {t("Sign out all other sessions")}
          </Button>
        </div>
      )}
    </div>
  );
}
