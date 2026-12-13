"use client";

import { useState } from "react";
import { setPanorama, usePanorama, type LampTone } from "./panorama-store";
import { StudioObjectPanel } from "./StudioObjectPanel";
import styles from "./WindowStudio.module.css";

const TONES: [LampTone, string, string][] = [["warm", "Hangat", "Warm"], ["neutral", "Netral", "Neutral"], ["cool", "Sejuk", "Cool"]];
export const lampToneLabel = (tone: string, locale: "id" | "en") => TONES.find(([value]) => value === tone)?.[locale === "en" ? 2 : 1] ?? tone;
export const LAMP_TONES = TONES.map(([value]) => value);

/** Clicking the shade switches the lamp and opens its card: brightness and colour temperature. */
export function StudioLamp({ locale }: { locale: "id" | "en" }) {
  const { lampOn, lampLevel, lampTone } = usePanorama();
  const [open, setOpen] = useState(false);
  const english = locale === "en";
  return <>
    <button type="button" className={styles.lampHotspot} data-studio-lamp aria-pressed={lampOn} aria-haspopup="dialog" aria-expanded={open} onPointerDown={event => event.stopPropagation()}
      onClick={() => { setPanorama({ lampOn: !lampOn }); setOpen(true); }} aria-label={english ? `Desk lamp, ${lampOn ? "on" : "off"}. Click to switch it.` : `Lampu meja, ${lampOn ? "menyala" : "mati"}. Klik untuk menyalakan atau mematikan.`} />
    {open && <StudioObjectPanel kind="lamp" title={english ? "Desk lamp" : "Lampu meja"} locale={locale} onClose={() => setOpen(false)}>
      <div className={styles.panelChoices} role="group" aria-label={english ? "Power" : "Daya"}>
        <button type="button" aria-pressed={lampOn} onClick={() => setPanorama({ lampOn: true })}>{english ? "On" : "Nyala"}</button>
        <button type="button" aria-pressed={!lampOn} onClick={() => setPanorama({ lampOn: false })}>{english ? "Off" : "Mati"}</button>
      </div>
      <label>{english ? "Brightness" : "Kecerahan"} <output>{lampOn ? lampLevel : 0}%</output><input type="range" min="10" max="100" step="5" value={lampLevel} onChange={event => setPanorama({ lampLevel: Number(event.target.value), lampOn: true })} /></label>
      <div className={styles.panelChoices} role="group" aria-label={english ? "Colour temperature" : "Suhu warna"}>
        {TONES.map(([tone, id, en]) => <button key={tone} type="button" aria-pressed={lampTone === tone} onClick={() => setPanorama({ lampTone: tone })}>{english ? en : id}</button>)}
      </div>
    </StudioObjectPanel>}
  </>;
}
