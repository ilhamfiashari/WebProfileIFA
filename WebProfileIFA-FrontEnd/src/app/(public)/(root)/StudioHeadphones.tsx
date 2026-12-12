"use client";

import { Headphones, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import styles from "./WindowStudio.module.css";

const TRACKS = [
  { id: "city-afterglow", en: "City Afterglow", idLabel: "Pendar Kota" },
  { id: "across-the-water", en: "Across the Water", idLabel: "Di Seberang Sungai" },
  { id: "first-light", en: "First Light", idLabel: "Cahaya Pagi" },
] as const;

export function StudioHeadphones({ locale }: { locale: "id" | "en" }) {
  const en = locale === "en";
  const dialogId = useId();
  const titleId = useId();
  const player = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [open, setOpen] = useState(false);
  const [track, setTrack] = useState<(typeof TRACKS)[number]["id"]>(TRACKS[0].id);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, []);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.headphones}
        data-studio-headphones
        data-playing={playing}
        aria-label={en ? "Open studio music player" : "Buka pemutar musik studio"}
        title={en ? "Studio music" : "Musik studio"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => {
          const dialog = player.current;
          if (!dialog || dialog.open) return;
          dialog.showModal();
          setOpen(true);
        }}
      />
      <dialog
        ref={player}
        id={dialogId}
        className={`${styles.settings} ${styles.musicPlayer}`}
        aria-labelledby={titleId}
        data-studio-music
        data-ui
        onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
        onClick={(event) => { if (event.target === event.currentTarget) player.current?.close(); }}
      >
        <div className={styles.settingsHeader}>
          <div>
            <h2 id={titleId}><Headphones size={22} aria-hidden="true" />{en ? "Studio music" : "Musik studio"}</h2>
            <p>{en ? "Original instrumental tracks composed for this studio." : "Musik instrumental orisinal yang dibuat untuk studio ini."}</p>
          </div>
          <button type="button" aria-label={en ? "Close player" : "Tutup pemutar"} onClick={() => player.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <label className={styles.musicTrack}>
          {en ? "Track" : "Lagu"}
          <select value={track} onChange={(event) => {
            const next = TRACKS.find((option) => option.id === event.target.value);
            if (!next) return;
            audio.current?.pause();
            setFailed(false);
            setTrack(next.id);
          }}>
            {TRACKS.map((option) => <option key={option.id} value={option.id}>{en ? option.en : option.idLabel}</option>)}
          </select>
        </label>
        <audio
          ref={audio}
          src={`/audio/studio/${track}.mp3`}
          controls
          loop
          preload="none"
          aria-label={en ? "Playback controls" : "Kontrol pemutaran"}
          onPlay={() => { setPlaying(true); setFailed(false); }}
          onPause={() => setPlaying(false)}
          onError={() => { setPlaying(false); setFailed(true); }}
        />
        {failed && <p className={styles.musicError} role="status">{en ? "This track could not load. Try another track." : "Lagu ini gagal dimuat. Coba pilih lagu lain."}</p>}
      </dialog>
    </>
  );
}
