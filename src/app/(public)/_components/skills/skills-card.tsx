"use client";

import * as Dialog from "@radix-ui/react-dialog";

import type { SkillEntry } from "@/utils/api";
import { Icons } from "../common/icons";
import Rating from "./rating";
import { useT } from "@/i18n/client";

interface SkillsCardProps {
  skills: SkillEntry[];
}

export default function SkillsCard({ skills }: SkillsCardProps) {
  const t = useT();
  return (
    <div className="mx-auto grid justify-center gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => {
        const SkillIcon = Icons[skill.icon as keyof typeof Icons] ?? Icons.star;
        const details = (skill.details ?? "")
          .split("\n")
          .map((detail) => detail.trim())
          .filter(Boolean);

        return (
          <Dialog.Root key={skill.id}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="group relative overflow-hidden rounded-lg border bg-background p-2 text-left transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                aria-label={t("View details for {name}", { name: skill.name })}
              >
                <div className="flex h-57.5 flex-col justify-between rounded-md p-6 sm:h-57.5">
                  <SkillIcon className="h-12.5 w-12.5 transition-transform group-hover:scale-110" />
                  <div className="space-y-2">
                    <h3 className="font-bold">{skill.name}</h3>
                    <p className="text-sm text-muted-foreground">{skill.description}</p>
                    <div className="flex items-end justify-between gap-3">
                      <Rating stars={skill.rating} />
                      <span className="inline-flex items-center text-xs font-medium text-primary">
                        {t("View details")}
                        <Icons.arrowRight className="ml-1 h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            </Dialog.Trigger>

            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
              <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-6 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
                <div className="flex items-start gap-4 pr-8">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <SkillIcon className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <Dialog.Title className="text-xl font-bold text-foreground">
                      {skill.name}
                    </Dialog.Title>
                    <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                      {skill.description}
                    </Dialog.Description>
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Detailed capabilities")}
                  </h4>
                  {details.length > 0 ? (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {details.map((detail) => (
                        <li
                          key={detail}
                          className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm"
                        >
                          <Icons.check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t("Details will be added soon.")}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t pt-4">
                  <Rating stars={skill.rating} />
                  <Dialog.Close className="rounded-lg border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    {t("Close")}
                  </Dialog.Close>
                </div>

                <Dialog.Close
                  className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
  );
}
