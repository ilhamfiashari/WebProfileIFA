"use client";

import { PanelsTopLeft, Pause, Play, Settings2, X } from "lucide-react";
import { useRef } from "react";
import type { SolarMode, SolarPhase } from "@/lib/solar-phase";
import { weatherLabel, type WeatherScene } from "@/lib/local-weather";
import { phaseLabels, previewWeather, type WeatherMode, type useStudioAtmosphere } from "./studio-atmosphere";
import styles from "./WindowStudio.module.css";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import type { DeskSettings } from "./desk-settings";
import { StudioDeskFields, StudioNetFields } from "./StudioDeskControls";

export function StudioToolbar({ locale, phase, scene, preview, paused, onPause, onTheme, onSettings, inline = false }: { locale: "id" | "en"; phase: SolarPhase; scene: WeatherScene; preview: boolean; paused: boolean; onPause: () => void; onTheme: () => void; onSettings: () => void; inline?: boolean }) {
  const en = locale === "en";
  return <div className={`${styles.sceneTools} ${inline ? styles.inlineTools : ""}`} data-ui data-studio-toolbar>
    <span title={preview ? en ? "Scenery preview" : "Pratinjau pemandangan" : en ? "Live local time and weather" : "Waktu dan cuaca setempat"}>{preview && <small>{en ? "Preview" : "Pratinjau"}:</small>}{phaseLabels[phase][en ? 1 : 0]}<i />{weatherLabel(scene, locale)}</span>
    <button type="button" onClick={onTheme}><PanelsTopLeft size={17} />{en ? "Change theme" : "Ganti tema"}</button>
    <button type="button" onClick={onPause} aria-label={paused ? en ? "Play animation" : "Putar animasi" : en ? "Pause animation" : "Jeda animasi"} aria-pressed={paused}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
    <button type="button" onClick={onSettings} aria-haspopup="dialog"><Settings2 size={17} />{en ? "Studio settings" : "Atur studio"}</button>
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

export function ClassicStudioControls({ locale, atmosphere, paused, onPause, onTheme, desk, deskCopy, netCopy, powerOn, onPower, tone, onTone, channels, active, onChannel }: {
  locale: "id" | "en"; atmosphere: ReturnType<typeof useStudioAtmosphere>; paused: boolean; onPause: () => void; onTheme: () => void;
  desk: DeskSettings; deskCopy: StudioCopy["desk"]; netCopy: StudioCopy["net"]; powerOn: boolean; onPower: (value: boolean) => void; tone: string; onTone: (value: "green" | "amber") => void;
  channels: { id: string; title: string }[]; active: string; onChannel: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), en = locale === "en";
  return <>
    <StudioToolbar locale={locale} phase={atmosphere.phase} scene={atmosphere.scene} preview={atmosphere.preview} paused={paused} onPause={onPause} onTheme={onTheme} onSettings={() => dialog.current?.showModal()} inline />
    <dialog ref={dialog} className={styles.settings} data-classic-settings aria-labelledby="classic-studio-settings-title" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.settingsHeader}><div><h2 id="classic-studio-settings-title">{en ? "Classic workspace" : "Studio klasik"}</h2><p>{en ? "Set the view and the objects on your desk." : "Atur pemandangan dan objek di meja Anda."}</p></div><button type="button" onClick={() => dialog.current?.close()} aria-label={en ? "Close settings" : "Tutup pengaturan"}><X size={20} /></button></div>
      <div className={styles.fields}>
        <StudioAtmosphereFields locale={locale} mode={atmosphere.mode} weatherMode={atmosphere.weatherMode} onMode={atmosphere.setMode} onWeather={atmosphere.setWeatherMode} weatherOptions={classicWeather} weatherNames={classicWeatherLabels} />
        <label>{en ? "Computer power" : "Daya komputer"}<select value={powerOn ? "on" : "off"} onChange={event => onPower(event.target.value === "on")}><option value="on">{en ? "On" : "Nyala"}</option><option value="off">{en ? "Off" : "Mati"}</option></select></label>
        <label>{en ? "Screen color" : "Warna layar"}<select value={tone} onChange={event => onTone(event.target.value as "green" | "amber")}><option value="green">{en ? "Green" : "Hijau"}</option><option value="amber">Amber</option></select></label>
        <label>{en ? "Monitor channel" : "Kanal monitor"}<select value={active} onChange={event => onChannel(event.target.value)}>{channels.map(channel => <option key={channel.id} value={channel.id}>{channel.title}</option>)}</select></label>
        <StudioDeskFields locale={locale} copy={deskCopy} settings={desk} />
        <StudioNetFields copy={deskCopy} net={netCopy} settings={desk} />
      </div>
      <p className={styles.settingsNote}>{en ? "Automatic scenery follows local sunrise, sunset and current weather. Manual selections preview scenery; the desk clock stays live." : "Mode otomatis mengikuti matahari terbit, terbenam, dan cuaca setempat. Pilihan manual adalah pratinjau pemandangan; jam meja tetap berjalan."}</p>
      <button type="button" className={styles.done} onClick={() => dialog.current?.close()}>{en ? "Enjoy the view" : "Nikmati pemandangan"}</button>
    </dialog>
  </>;
}
