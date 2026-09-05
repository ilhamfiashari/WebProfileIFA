"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SelfBookButton({ activityId, date }: { activityId: string; date: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleBook = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/${activityId}/self-booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Gagal mendaftar jadwal.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mendaftar jadwal.");
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handleBook}
        disabled={busy}
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Memproses…" : "Pilih"}
      </button>
      {error && <p className="max-w-40 text-xs text-red-600">{error}</p>}
    </div>
  );
}
