"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useMemo, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import type { SkillEntry } from "@/utils/api";
import { Icons } from "../common/icons";
import Rating from "./rating";

interface SkillsCardProps {
  skills: SkillEntry[];
  showFilters?: boolean;
}

type DomainKey = "all" | "security" | "iot" | "software";

function classifyDomain(skill: SkillEntry): Exclude<DomainKey, "all"> {
  const text = `${skill.name} ${skill.description} ${skill.details ?? ""}`.toLowerCase();
  if (
    text.includes("stego") ||
    text.includes("cyber") ||
    text.includes("security") ||
    text.includes("crypto") ||
    text.includes("blockchain")
  ) {
    return "security";
  }
  if (
    text.includes("iot") ||
    text.includes("embedded") ||
    text.includes("sensor") ||
    text.includes("pervasive")
  ) {
    return "iot";
  }
  return "software";
}

const DOMAIN_STYLE: Record<
  Exclude<DomainKey, "all">,
  {
    accent: string;
    iconBg: string;
    badge: string;
    labelId: string;
    labelEn: string;
  }
> = {
  security: {
    accent: "from-emerald-500/80 via-teal-500/70 to-cyan-500/70",
    iconBg: "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
    badge: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300",
    labelId: "Keamanan & Steganografi",
    labelEn: "Security & Steganography",
  },
  iot: {
    accent: "from-amber-500/80 via-orange-500/70 to-rose-500/60",
    iconBg: "bg-amber-500/12 text-amber-600 ring-amber-500/20 dark:text-amber-400",
    badge: "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300",
    labelId: "IoT & Embedded",
    labelEn: "IoT & Embedded",
  },
  software: {
    accent: "from-blue-500/80 via-indigo-500/70 to-violet-500/70",
    iconBg: "bg-indigo-500/12 text-indigo-600 ring-indigo-500/20 dark:text-indigo-400",
    badge: "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300",
    labelId: "AI & Rekayasa Sistem",
    labelEn: "AI & Systems Engineering",
  },
};

export default function SkillsCard({ skills, showFilters = false }: SkillsCardProps) {
  const t = useT();
  const en = useLocale() === "en";
  const [domain, setDomain] = useState<DomainKey>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const map: Record<DomainKey, number> = { all: skills.length, security: 0, iot: 0, software: 0 };
    for (const s of skills) map[classifyDomain(s)] += 1;
    return map;
  }, [skills]);

  const visibleSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((skill) => {
      if (domain !== "all" && classifyDomain(skill) !== domain) return false;
      if (!q) return true;
      return `${skill.name} ${skill.description} ${skill.details ?? ""}`.toLowerCase().includes(q);
    });
  }, [skills, domain, query]);

  const filterOptions: Array<{ key: DomainKey; label: string }> = [
    { key: "all", label: en ? "All topics" : "Semua bidang" },
    { key: "security", label: en ? "Security & Stego" : "Keamanan & Stego" },
    { key: "iot", label: en ? "IoT & Embedded" : "IoT & Embedded" },
    { key: "software", label: en ? "AI & Software" : "AI & Perangkat Lunak" },
  ];

  return (
    <div className="space-y-6">
      {showFilters && skills.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card/60 p-4 backdrop-blur-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={en ? "Filter research interests" : "Filter bidang minat"}>
            {filterOptions.map((opt) => {
              const active = domain === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDomain(opt.key)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border/70 bg-background/80 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  ].join(" ")}
                >
                  <span>{opt.label}</span>
                  <span
                    className={[
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                      active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground",
                    ].join(" ")}
                  >
                    {counts[opt.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Icons.search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={en ? "Search interests or topics..." : "Cari minat atau topik..."}
              aria-label={en ? "Search interests" : "Cari bidang minat"}
              className="w-full rounded-xl border border-border/70 bg-background/90 py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
      )}

      {visibleSkills.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-12 text-center">
          <Icons.search className="mb-3 h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">
            {en ? "No matching research interests found." : "Tidak ada bidang minat yang cocok."}
          </p>
          <button
            type="button"
            onClick={() => {
              setDomain("all");
              setQuery("");
            }}
            className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-muted"
          >
            {en ? "Reset filter" : "Atur ulang filter"}
          </button>
        </div>
      ) : (
        <div className="mx-auto grid justify-center gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSkills.map((skill, idx) => {
            const SkillIcon = Icons[skill.icon as keyof typeof Icons] ?? Icons.star;
            const details = (skill.details ?? "")
              .split("\n")
              .map((detail) => detail.trim())
              .filter(Boolean);
            const cat = classifyDomain(skill);
            const theme = DOMAIN_STYLE[cat];
            const previewDetails = details.slice(0, 3);
            const extraCount = Math.max(0, details.length - previewDetails.length);

            return (
              <Dialog.Root key={skill.id}>
                <Dialog.Trigger asChild>
                  <button
                    type="button"
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/75 bg-card/85 text-left shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/45 hover:shadow-xl hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    aria-label={t("View details for {name}", { name: skill.name })}
                  >
                    <div className={`h-1.5 w-full bg-gradient-to-r ${theme.accent} opacity-80 transition-opacity group-hover:opacity-100`} />

                    <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-110 ${theme.iconBg}`}>
                            <SkillIcon className="h-6 w-6" />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${theme.badge}`}>
                              {en ? theme.labelEn : theme.labelId}
                            </span>
                            <span className="font-mono text-[11px] text-muted-foreground/70">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                            {skill.name}
                          </h3>
                          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {skill.description}
                          </p>
                        </div>

                        {previewDetails.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {previewDetails.map((item) => (
                              <span
                                key={item}
                                className="rounded-md border border-border/60 bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground/85"
                              >
                                {item}
                              </span>
                            ))}
                            {extraCount > 0 && (
                              <span className="rounded-md border border-dashed border-border/70 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                +{extraCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
                        <Rating stars={skill.rating} />
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          <span>{t("View details")}</span>
                          <Icons.arrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </button>
                </Dialog.Trigger>

                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid max-h-[85vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 gap-6 overflow-y-auto rounded-2xl border border-border bg-background p-0 shadow-2xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
                    <div className={`h-2 w-full bg-gradient-to-r ${theme.accent}`} />

                    <div className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
                      <div className="flex items-start gap-4 pr-8">
                        <div className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-xl ring-1 ${theme.iconBg}`}>
                          <SkillIcon className="h-6 w-6" />
                        </div>
                        <div className="space-y-1.5">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}>
                            {en ? theme.labelEn : theme.labelId}
                          </span>
                          <Dialog.Title className="text-xl font-bold tracking-tight text-foreground">
                            {skill.name}
                          </Dialog.Title>
                          <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                            {skill.description}
                          </Dialog.Description>
                        </div>
                      </div>

                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {t("Detailed capabilities")}
                          </h4>
                          {details.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {details.length} {en ? "focus areas" : "cakupan topik"}
                            </span>
                          )}
                        </div>
                        {details.length > 0 ? (
                          <ul className="grid gap-2.5 sm:grid-cols-2">
                            {details.map((detail) => (
                              <li
                                key={detail}
                                className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5 text-sm text-foreground"
                              >
                                <Icons.check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                <span className="leading-snug">{detail}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            {t("Details will be added soon.")}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-border/70 pt-4">
                        <div className="flex items-center gap-2.5">
                          <Rating stars={skill.rating} />
                          <span className="text-xs font-medium text-muted-foreground">
                            {skill.rating}/5
                          </span>
                        </div>
                        <Dialog.Close className="rounded-xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          {t("Close")}
                        </Dialog.Close>
                      </div>
                    </div>

                    <Dialog.Close
                      className="absolute right-4 top-5 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      aria-label={t("Close dialog")}
                    >
                      <Icons.close className="h-4 w-4" />
                    </Dialog.Close>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            );
          })}
        </div>
      )}
    </div>
  );
}
