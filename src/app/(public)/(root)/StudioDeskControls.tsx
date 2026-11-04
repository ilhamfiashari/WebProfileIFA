"use client";

import type { StudioCopy } from "@/i18n/dictionary/studio";
import {
  type DeskSettings,
  LAMP_TONES,
  type LampTone,
  NET_ACTIVITY,
  QUALITIES,
  RGB_MODES,
  RGB_PRESETS,
  type RgbMode,
  SHELF_MODES,
  type ShelfMode,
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

/** A 20–150 % level slider that is disabled while its light is off. */
function LevelField({
  label,
  value,
  disabled,
  data,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  data: string;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span>
        {label}
        <output>{Math.round(value * 100)}%</output>
      </span>
      <input
        type="range"
        {...{ [data]: true }}
        min={20}
        max={150}
        step={5}
        disabled={disabled}
        value={Math.round(value * 100)}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
    </label>
  );
}

function OnOff({
  label,
  value,
  copy,
  data,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  copy: StudioCopy["desk"];
  data: string;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label>
      {label}
      <select
        {...{ [data]: true }}
        disabled={disabled}
        value={value ? "on" : "off"}
        onChange={(event) => onChange(event.target.value === "on")}
      >
        <option value="on">{copy.on}</option>
        <option value="off">{copy.off}</option>
      </select>
    </label>
  );
}

/** Steady / Blink / Pulse / Flicker for one shelf light. */
function ShelfModeField({
  label,
  value,
  net,
  data,
  disabled,
  onChange,
}: {
  label: string;
  value: ShelfMode;
  net: StudioCopy["net"];
  data: string;
  disabled: boolean;
  onChange: (value: ShelfMode) => void;
}) {
  return (
    <label>
      {label}
      <select
        {...{ [data]: true }}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value as ShelfMode)}
      >
        {SHELF_MODES.map((mode) => (
          <option key={mode} value={mode}>
            {net.shelfModes[mode]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Map, shelf-light and simulated-network fields of the classic "Atur studio" dialog. */
export function StudioNetFields({
  copy,
  net,
  settings,
}: {
  copy: StudioCopy["desk"];
  net: StudioCopy["net"];
  settings: DeskSettings;
}) {
  return (
    <>
      <fieldset className={styles.group} data-desk-shelf>
        <legend>{net.shelf}</legend>
        {/* Two columns: the amber globe on the left, the cloud neon on the right. */}
        <OnOff
          label={net.amberPower}
          value={settings.amberOn}
          copy={copy}
          data="data-amber-power"
          onChange={(amberOn) => setDeskSettings({ amberOn })}
        />
        <OnOff
          label={net.cloudPower}
          value={settings.cloudOn}
          copy={copy}
          data="data-cloud-power"
          onChange={(cloudOn) => setDeskSettings({ cloudOn })}
        />
        <LevelField
          label={net.amberLevel}
          value={settings.amberLevel}
          disabled={!settings.amberOn}
          data="data-amber-level"
          onChange={(amberLevel) => setDeskSettings({ amberLevel })}
        />
        <LevelField
          label={net.cloudLevel}
          value={settings.cloudLevel}
          disabled={!settings.cloudOn}
          data="data-cloud-level"
          onChange={(cloudLevel) => setDeskSettings({ cloudLevel })}
        />
        <ShelfModeField
          label={net.amberMode}
          value={settings.amberMode}
          net={net}
          data="data-amber-mode"
          disabled={!settings.amberOn}
          onChange={(amberMode) => setDeskSettings({ amberMode })}
        />
        <ShelfModeField
          label={net.cloudMode}
          value={settings.cloudMode}
          net={net}
          data="data-cloud-mode"
          disabled={!settings.cloudOn}
          onChange={(cloudMode) => setDeskSettings({ cloudMode })}
        />
        <label>
          <span>
            {net.shelfSpeed}
            <output>{Math.round(settings.shelfSpeed * 100)}%</output>
          </span>
          <input
            type="range"
            data-shelf-speed
            min={50}
            max={150}
            step={10}
            disabled={settings.amberMode === "steady" && settings.cloudMode === "steady"}
            value={Math.round(settings.shelfSpeed * 100)}
            onChange={(event) => setDeskSettings({ shelfSpeed: Number(event.target.value) / 100 })}
          />
        </label>
        <p className={styles.hint}>{net.shelfModeNote}</p>
      </fieldset>
      <fieldset className={styles.group} data-desk-net>
        <legend>{net.network}</legend>
        <OnOff
          label={net.mapMotion}
          value={settings.mapMotion}
          copy={copy}
          data="data-map-motion"
          onChange={(mapMotion) => setDeskSettings({ mapMotion })}
        />
        <div className={styles.toneRow} role="radiogroup" aria-label={net.activity}>
          <span className={styles.rowLabel}>{net.activity}</span>
          <div className={styles.segments}>
            {NET_ACTIVITY.map((level) => (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={settings.netActivity === level}
                data-net-activity={level}
                onClick={() => setDeskSettings({ netActivity: level })}
              >
                {net.activities[level]}
              </button>
            ))}
          </div>
        </div>
      </fieldset>
    </>
  );
}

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

/** Mascot animation and the studio-wide animation quality of the "Atur studio" dialog. */
export function StudioMascotFields({
  copy,
  mascots,
  panel,
  settings,
}: {
  copy: StudioCopy["desk"];
  mascots: StudioCopy["mascots"];
  panel: StudioCopy["panel"];
  settings: DeskSettings;
}) {
  return (
    <>
      <fieldset className={styles.group} data-desk-mascots>
        <legend>{mascots.group}</legend>
        <OnOff
          label={mascots.robotMotion}
          value={settings.robotMotion}
          copy={copy}
          data="data-robot-motion"
          onChange={(robotMotion) => setDeskSettings({ robotMotion })}
        />
        <OnOff
          label={mascots.robotPatrol}
          value={settings.robotPatrol}
          copy={copy}
          data="data-robot-patrol"
          disabled={!settings.robotMotion}
          onChange={(robotPatrol) => setDeskSettings({ robotPatrol })}
        />
        <OnOff
          label={mascots.robotFollow}
          value={settings.robotFollow}
          copy={copy}
          data="data-robot-follow"
          disabled={!settings.robotMotion}
          onChange={(robotFollow) => setDeskSettings({ robotFollow })}
        />
        <p className={styles.hint}>{mascots.robotFollowNote}</p>
        <OnOff
          label={mascots.professorMotion}
          value={settings.professorMotion}
          copy={copy}
          data="data-professor-motion"
          onChange={(professorMotion) => setDeskSettings({ professorMotion })}
        />
      </fieldset>
      <fieldset className={styles.group} data-desk-quality>
        <legend>{panel.quality}</legend>
        <div className={styles.toneRow} role="radiogroup" aria-label={panel.quality}>
          <div className={`${styles.segments} ${styles.four}`}>
            {QUALITIES.map((quality) => (
              <button
                key={quality}
                type="button"
                role="radio"
                aria-checked={settings.quality === quality}
                data-quality={quality}
                onClick={() => setDeskSettings({ quality })}
              >
                {panel.qualities[quality]}
              </button>
            ))}
          </div>
          <p className={styles.hint}>{panel.qualityNote}</p>
        </div>
      </fieldset>
    </>
  );
}
