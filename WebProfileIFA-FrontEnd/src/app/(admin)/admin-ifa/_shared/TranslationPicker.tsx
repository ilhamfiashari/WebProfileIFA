"use client";

import Label from "@/components/form/Label";
import { useT } from "@/i18n/client";
import { useState } from "react";
import { TranslationEditor } from "./TranslationEditor";

/** For records edited inline on a list page: pick one, then translate it. */
export function TranslationPicker({
  entity,
  options,
  title = "Translations",
}: {
  entity: string;
  options: { id: string; label: string }[];
  title?: string;
}) {
  const t = useT();
  const [selected, setSelected] = useState("");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex w-full max-w-2xl flex-col gap-2">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        <Label htmlFor={`pick-${entity}`}>{t("Choose an item to translate")}</Label>
        <select
          id={`pick-${entity}`}
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        >
          <option value="">{t("Select…")}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </div>
      {selected && <TranslationEditor key={selected} entity={entity} id={selected} />}
    </div>
  );
}
