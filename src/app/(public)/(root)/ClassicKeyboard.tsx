"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { RGB_MODES, type DeskSettings, setDeskSettings } from "./desk-settings";
import styles from "./ClassicKeyboard.module.css";

const THEMES = [
  { color: "#00d0ff", label: ["Es biru", "Glacier"] },
  { color: "#ffb020", label: ["Senja", "Sunset"] },
  { color: "#2bff88", label: ["Zamrud", "Emerald"] },
  { color: "#7b5cff", label: ["Ametis", "Amethyst"] },
  { color: "#ff3d6e", label: ["Mawar", "Rose"] },
  { color: "#ffffff", label: ["Putih", "White"] },
];

export function ClassicKeyboard({ copy, settings, locale }: {
  copy: StudioCopy["desk"];
  settings: DeskSettings;
  locale: "id" | "en";
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const en = locale === "en";
  const title = en ? "Keyboard themes" : "Tema keyboard";

  return (
    <>
      <button
        type="button"
        className={styles.target}
        data-classic-keyboard
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-label={title}
        title={title}
        onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          panel.current?.style.setProperty("--trigger-x", `${rect.left + rect.width / 2}px`);
          panel.current?.style.setProperty("--trigger-offset", `${window.innerHeight - rect.top + 8}px`);
        }}
      />
      <div ref={panel} id={id} popover="auto" role="dialog" aria-labelledby={id + "-title"} className={styles.panel} data-classic-keyboard-panel data-ui>
        <div className={styles.heading}>
          <strong id={id + "-title"}>{title}</strong>
          <button type="button" className={styles.close} popoverTarget={id} popoverTargetAction="hide" aria-label={en ? "Close" : "Tutup"}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.effects} role="group" aria-label={copy.mode}>
          {RGB_MODES.map(mode => (
            <button key={mode} type="button" aria-pressed={settings.rgbMode === mode} onClick={() => setDeskSettings({ rgbMode: mode })}>
              {copy.modes[mode]}
            </button>
          ))}
        </div>
        <div className={styles.themes} role="group" aria-label={copy.color}>
          {THEMES.map(({ color, label }) => (
            <button key={color} type="button" title={label[en ? 1 : 0]} aria-label={label[en ? 1 : 0]}
              aria-pressed={settings.rgbMode === "static" && settings.rgbColor === color}
              onClick={() => setDeskSettings({ rgbMode: "static", rgbColor: color })}>
              <span aria-hidden="true" style={{ backgroundColor: color }} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
