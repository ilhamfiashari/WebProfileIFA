"use client";

import type { StudioCopy } from "@/i18n/dictionary/studio";
import {
  type DeskSettings,
  LAMP_TONES,
  type LampTone,
  RGB_MODES,
  RGB_PRESETS,
  type RgbMode,
  setDeskSettings,
} from "./desk-settings";
import styles from "./StudioDeskControls.module.css";

const presetNames: Record<string, [string, string]> = {
  "#7b5cff": ["ungu", "Violet"],
  "#00d0ff": ["sian", "Cyan"],
  "#2bff88": ["hijau", "Green"],
  "#ffb020": ["amber", "Amber"],
  "#ff3d6e": ["merah muda", "Pink"],
  "#ffffff": ["putih", "White"],
};

/** Keyboard RGB and desk-lamp fields of the classic "Atur studio" dialog. */
export function StudioDeskFields({
  locale,
  copy,
  settings,
}: {
  locale: "id" | "en";
  copy: StudioCopy["desk"];
  settings: DeskSettings;
}) {
  const colorless = settings.rgbMode === "wave" || settings.rgbMode === "off";
  const lit = settings.rgbMode !== "off";
  return (
    <>
      <fieldset className={styles.group} data-desk-keyboard>
        <legend>{copy.keyboard}</legend>
        <label>
          {copy.mode}
          <select
            data-rgb-mode
            value={settings.rgbMode}
            onChange={(event) => setDeskSettings({ rgbMode: event.target.value as RgbMode })}
          >
            {RGB_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {copy.modes[mode]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>
            {copy.brightness}
            <output>{Math.round(settings.rgbBrightness * 100)}%</output>
          </span>
          <input
            type="range"
            data-rgb-brightness
            min={5}
            max={100}
            step={5}
            disabled={!lit}
            value={Math.round(settings.rgbBrightness * 100)}
            onChange={(event) =>
              setDeskSettings({ rgbBrightness: Number(event.target.value) / 100 })
            }
          />
        </label>
        <div
          className={styles.colorRow}
          role="group"
          aria-label={copy.color}
          data-disabled={colorless}
        >
          <span className={styles.rowLabel}>{copy.color}</span>
          <div className={styles.swatches}>
            {RGB_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                className={styles.swatch}
                style={{ background: hex }}
                aria-pressed={settings.rgbColor === hex}
                aria-label={copy.preset.replace(
                  "{color}",
                  presetNames[hex][locale === "en" ? 1 : 0],
                )}
                disabled={colorless}
                data-rgb-preset={hex}
                onClick={() => setDeskSettings({ rgbColor: hex })}
              />
            ))}
            <label className={styles.custom} title={copy.customColor}>
              <input
                type="color"
                data-rgb-color
                aria-label={copy.customColor}
                disabled={colorless}
                value={settings.rgbColor}
                onChange={(event) => setDeskSettings({ rgbColor: event.target.value })}
              />
            </label>
          </div>
        </div>
      </fieldset>
      <fieldset className={styles.group} data-desk-lamp>
        <legend>{copy.lamp}</legend>
        <label>
          {copy.lampPower}
          <select
            data-lamp-power
            value={settings.lampOn ? "on" : "off"}
            onChange={(event) => setDeskSettings({ lampOn: event.target.value === "on" })}
          >
            <option value="on">{copy.on}</option>
            <option value="off">{copy.off}</option>
          </select>
        </label>
        <label>
          <span>
            {copy.lampLevel}
            <output>{Math.round(settings.lampLevel * 100)}%</output>
          </span>
          <input
            type="range"
            data-lamp-level
            min={20}
            max={150}
            step={5}
            disabled={!settings.lampOn}
            value={Math.round(settings.lampLevel * 100)}
            onChange={(event) => setDeskSettings({ lampLevel: Number(event.target.value) / 100 })}
          />
        </label>
        <div className={styles.toneRow} role="radiogroup" aria-label={copy.lampTone}>
          <span className={styles.rowLabel}>{copy.lampTone}</span>
          <div className={styles.segments}>
            {LAMP_TONES.map((tone: LampTone) => (
              <button
                key={tone}
                type="button"
                role="radio"
                aria-checked={settings.lampTone === tone}
                data-lamp-tone={tone}
                data-tone={tone}
                disabled={!settings.lampOn}
                onClick={() => setDeskSettings({ lampTone: tone })}
              >
                <i aria-hidden="true" />
                {copy.tones[tone]}
              </button>
            ))}
          </div>
        </div>
      </fieldset>
    </>
  );
}
