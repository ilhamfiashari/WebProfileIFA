"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/i18n/client";

export function LocationFilter({ locations }: { locations: string[] }) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("lokasi", value);
    } else {
      params.delete("lokasi");
    }
    router.push(`?${params.toString()}`);
  };

  return (
    <select
      value={searchParams.get("lokasi") ?? ""}
      onChange={(e) => handleChange(e.target.value)}
      className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
    >
      <option value="">{t("Semua Lokasi")}</option>
      {locations.map((location) => (
        <option key={location} value={location}>
          {location}
        </option>
      ))}
    </select>
  );
}
