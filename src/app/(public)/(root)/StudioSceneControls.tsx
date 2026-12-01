"use client";

import { MapPin, MoonStar, PanelsTopLeft, Pause, Play, Settings2, Sun, X } from "lucide-react";
import { useRef, useState } from "react";
import type { SolarMode, SolarPhase } from "@/lib/solar-phase";
import { weatherLabel, type WeatherScene } from "@/lib/local-weather";
import { phaseLabels, previewWeather, type WeatherMode, type useStudioAtmosphere } from "./studio-atmosphere";
import styles from "./WindowStudio.module.css";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { type DeskSettings, resetDeskSettings, setDeskSettings } from "./desk-settings";
import { RENDER_QUALITIES, type AnimationQuality } from "./render-clock";
import { StudioDeskFields, StudioMascotFields, StudioNetFields } from "./StudioDeskControls";
import deskStyles from "./StudioDeskControls.module.css";

export function StudioToolbar({ locale, phase, scene, preview, paused, onPause, onTheme, onSettings, location }: { locale: "id" | "en"; phase: SolarPhase; scene: WeatherScene; preview: boolean; paused: boolean; onPause: () => void; onTheme?: () => void; onSettings: () => void; location?: string }) {
  const en = locale === "en";
  const panorama = location !== undefined;
  const skyLabel = `${phaseLabels[phase][en ? 1 : 0]} · ${weatherLabel(scene, locale)}`;
  const tooltip = preview ? en ? "Scenery preview" : "Pratinjau pemandangan" : en ? "Live local time and weather" : "Waktu dan cuaca setempat";
  return <div className={`${styles.sceneTools} ${panorama ? styles.panoramaTools : styles.inlineTools}`} data-ui data-studio-toolbar>
    {panorama && <p className={styles.location}><MapPin size={17} aria-hidden="true" />{location}</p>}
    <span className={styles.skyStatus} title={tooltip}>
      {panorama && (phase === "night" ? <MoonStar size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />)}
      <span>{preview && <small>{en ? "Preview: " : "Pratinjau: "}</small>}{skyLabel}</span>
    </span>
    <div className={styles.toolActions}>
      {onTheme && <button type="button" onClick={onTheme}><PanelsTopLeft size={17} aria-hidden="true" />{en ? "Change theme" : "Ganti tema"}</button>}
      <button type="button" onClick={onPause} aria-label={paused ? en ? "Play animation" : "Putar animasi" : en ? "Pause animation" : "Jeda animasi"} aria-pressed={paused}>{paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}</button>
      <button type="button" onClick={onSettings} aria-haspopup="dialog"><Settings2 size={17} aria-hidden="true" />{en ? "Studio settings" : "Atur studio"}</button>
    </div>
  </div>;
}

/** The classic window's weather modes (brief E): Cerah, Berawan, Gerimis, Hujan, Badai, Berkabut. */
const classicWeather = ["clear", "overcast", "drizzle", "rain", "storm", "fog"] as const satisfies readonly WeatherScene[];
const classicWeatherLabels: Partial<Record<WeatherScene, [string, string]>> = { overcast: ["Berawan", "Cloudy"] };

export function StudioAtmosphereFields({ locale, mode, weatherMode, onMode, onWeather, weatherOptions = previewWeather, weatherNames = {} }: { locale: "id" | "en"; mode: SolarMode; weatherMode: WeatherMode; onMode: (mode: SolarMode) => void; onWeather: (mode: WeatherMode) => void; weatherOptions?: readonly WeatherScene[]; weatherNames?: Partial<Record<WeatherScene, [string, string]>> }) {
  const en = locale === "en";
  return <>
    <label>{en ? "Time of day" : "Waktu pemandangan"}<select data-studio-time value={mode} onChange={event => onMode(event.target.value as SolarMode)}>{Object.entries(phaseLabels).map(([value, labels]) => <option key={value} value={value}>{labels[en ? 1 : 0]}</option>)}</select></label>
    <label>{en ? "Weather" : "Cuaca"}<select data-studio-weather value={weatherMode} onChange={event => onWeather(event.target.value as WeatherMode)}><option value="auto">{en ? "Actual weather" : "Cuaca aktual"}</option>{weatherOptions.map(value => <option key={value} value={value}>{weatherNames[value]?.[en ? 1 : 0] ?? weatherLabel(value, locale)}</option>)}</select></label>
  </>;
}

export function ClassicStudioControls({ locale, atmosphere, paused, onPause, onTheme, desk, deskCopy, netCopy, mascotCopy, panelCopy, powerOn, onPower, tone, onTone, channels, active, onChannel }: {
  locale: "id" | "en"; atmosphere: ReturnType<typeof useStudioAtmosphere>; paused: boolean; onPause: () => void; onTheme?: () => void;
  desk: DeskSettings; deskCopy: StudioCopy["desk"]; netCopy: StudioCopy["net"]; mascotCopy: StudioCopy["mascots"]; panelCopy: StudioCopy["panel"]; powerOn: boolean; onPower: (value: boolean) => void; tone: string; onTone: (value: "green" | "amber") => void;
  channels: { id: string; title: string }[]; active: string; onChannel: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), en = locale === "en";
  const [restored, setRestored] = useState(false);
  // Every studio object back to its default, including the live scenery and the CRT.
  const restore = () => { resetDeskSettings(); atmosphere.setMode("auto"); atmosphere.setWeatherMode("auto"); onPower(true); onTone("green"); setRestored(true); };
  return <>
    <StudioToolbar locale={locale} phase={atmosphere.phase} scene={atmosphere.scene} preview={atmosphere.preview} paused={paused} onPause={onPause} onTheme={onTheme} onSettings={() => { setRestored(false); dialog.current?.showModal(); }} />
    <dialog ref={dialog} className={styles.settings} data-classic-settings aria-labelledby="classic-studio-settings-title" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.settingsHeader}><div><h2 id="classic-studio-settings-title">{en ? "Classic workspace" : "Studio klasik"}</h2><p>{en ? "Set the view and the objects on your desk." : "Atur pemandangan dan objek di meja Anda."}</p></div><button type="button" onClick={() => dialog.current?.close()} aria-label={en ? "Close settings" : "Tutup pengaturan"}><X size={20} /></button></div>
      <div className={styles.fields}>
        <fieldset className={deskStyles.group} data-desk-quality>
          <legend>{panelCopy.quality}</legend>
          <label className={deskStyles.toneRow}>
            <span className="sr-only">{panelCopy.quality}</span>
            <select value={desk.quality} onChange={event => setDeskSettings({ quality: event.target.value as AnimationQuality })}>
              {RENDER_QUALITIES.map(option => <option key={option} value={option}>{panelCopy.qualities[option]}</option>)}
            </select>
          </label>
          <p className={deskStyles.hint}>{panelCopy.qualityNote}</p>
        </fieldset>
        <fieldset className={deskStyles.group} data-studio-scene><legend>{panelCopy.scene}</legend>
          <StudioAtmosphereFields locale={locale} mode={atmosphere.mode} weatherMode={atmosphere.weatherMode} onMode={atmosphere.setMode} onWeather={atmosphere.setWeatherMode} weatherOptions={classicWeather} weatherNames={classicWeatherLabels} />
        </fieldset>
        <fieldset className={deskStyles.group} data-studio-computer><legend>{panelCopy.computer}</legend>
          <label>{en ? "Computer power" : "Daya komputer"}<select value={powerOn ? "on" : "off"} onChange={event => onPower(event.target.value === "on")}><option value="on">{en ? "On" : "Nyala"}</option><option value="off">{en ? "Off" : "Mati"}</option></select></label>
          <label>{en ? "Screen color" : "Warna layar"}<select value={tone} onChange={event => onTone(event.target.value as "green" | "amber")}><option value="green">{en ? "Green" : "Hijau"}</option><option value="amber">Amber</option></select></label>
          <label>{en ? "Monitor channel" : "Kanal monitor"}<select value={active} onChange={event => onChannel(event.target.value)}>{channels.map(channel => <option key={channel.id} value={channel.id}>{channel.title}</option>)}</select></label>
        </fieldset>
        <StudioDeskFields locale={locale} copy={deskCopy} settings={desk} />
        <StudioNetFields copy={deskCopy} net={netCopy} settings={desk} />
        <StudioMascotFields copy={deskCopy} mascots={mascotCopy} settings={desk} />
      </div>
      <p className={styles.settingsNote}>{en ? "Automatic scenery follows local sunrise, sunset and current weather. Manual selections preview scenery; the desk clock stays live." : "Mode otomatis mengikuti matahari terbit, terbenam, dan cuaca setempat. Pilihan manual adalah pratinjau pemandangan; jam meja tetap berjalan."}</p>
      <button type="button" className={deskStyles.reset} data-studio-reset onClick={restore}>{panelCopy.reset}</button>
      <p className={deskStyles.resetStatus} role="status">{restored ? panelCopy.resetDone : ""}</p>
      <button type="button" className={styles.done} onClick={() => dialog.current?.close()}>{en ? "Enjoy the view" : "Nikmati pemandangan"}</button>
    </dialog>
  </>;
}
