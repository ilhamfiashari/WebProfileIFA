"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Pause, Play, Search, X } from "lucide-react";
import { useState } from "react";

import { useLocale } from "@/i18n/client";
import type { Domain, Interest } from "../../(root)/skills/profile-interests";
import ResearchVisual from "./research-visual";
import styles from "./skills.module.css";

function ResearchCard({ item, en, preview, paused }: { item: Interest; en: boolean; preview: boolean; paused: boolean }) {
  const topics = (item.details ?? "").split("\n").map(line => line.trim()).filter(Boolean);
  const Heading = preview ? "h3" : "h2";
  return (
    <Dialog.Root>
      <article className={styles.card}>
        <div className={styles.art}><ResearchVisual scene={item.art} paused={paused} /></div>
        <div className={styles.body}>
          <Heading>
            <Dialog.Trigger className={styles.trigger}>
              {item.name}
              <ArrowUpRight aria-hidden size={22} strokeWidth={1.7} />
            </Dialog.Trigger>
          </Heading>
          <p>{item.description}</p>
        </div>
      </article>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.backdrop} />
        <Dialog.Content className={styles.detail}>
          <div className={styles.art}><ResearchVisual scene={item.art} paused={paused} animate /></div>
          <div className={styles.detailBody}>
            <Dialog.Title>{item.name}</Dialog.Title>
            <Dialog.Description>{item.description}</Dialog.Description>
            {topics.length > 0 && (
              <>
                <h3>{en ? "Topics" : "Cakupan topik"}</h3>
                <ul>{topics.map((topic, i) => <li key={i}>{topic}</li>)}</ul>
              </>
            )}
            {item.rating != null && <p className={styles.rating}>{en ? "Proficiency" : "Tingkat penguasaan"} {item.rating}/5</p>}
          </div>
          <Dialog.Close className={styles.close} aria-label={en ? "Close" : "Tutup"}><X size={20} /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type Filter = Domain | "all";

export default function SkillsCard({ skills, showFilters = false }: { skills: Interest[]; showFilters?: boolean }) {
  const en = useLocale() === "en";
  const [domain, setDomain] = useState<Filter>("all");
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState("");
  const labels = {
    all: en ? "All fields" : "Semua",
    security: en ? "Security" : "Keamanan",
    iot: en ? "IoT & devices" : "IoT & Perangkat",
    software: en ? "Computing" : "Komputasi",
    intelligence: en ? "Intelligent Systems" : "Sistem Cerdas",
  };
  const counts = { all: skills.length, security: 0, iot: 0, software: 0, intelligence: 0 };
  const term = query.trim().toLowerCase();
  const results = skills.filter(skill => {
    counts[skill.domain]++;
    if (domain !== "all" && skill.domain !== domain) return false;
    // An acronym search should not match the middle of words like "blockchain".
    if (term === "ai" || term === "ml") return skill.domain === "intelligence";
    return [skill.name, skill.description, skill.details, skill.aliases, labels[skill.domain]]
      .some(value => value?.toLowerCase().includes(term));
  });
  const options = (Object.keys(labels) as Filter[]).filter(key => counts[key]);
  const playback = paused ? (en ? "Play animations" : "Putar animasi") : (en ? "Pause animations" : "Jeda animasi");
  const filterLabel = en ? "Filter by field" : "Filter berdasarkan bidang";
  const searchLabel = en ? "Search topics" : "Cari topik";

  return (
    <div className={showFilters ? styles.page : styles.preview}>
      {showFilters && (
        <header className={styles.hero}>
          <div>
            <h1>{en ? "Research Interests" : "Bidang Minat"}</h1>
            <p>{en
              ? "I develop intelligent systems that turn data into practical decisions. My research also covers information security and connected devices."
              : "Fokus riset saya adalah pengembangan sistem cerdas, keamanan informasi, dan Internet of Things."}</p>
          </div>
          <div className={styles.wave}><ResearchVisual scene="wave" paused={paused} animate /></div>
          <button type="button" className={styles.playback} onClick={() => setPaused(value => !value)}
            aria-label={playback} title={playback}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </header>
      )}
      {showFilters && skills.length > 0 && (
        <div className={styles.tools}>
          <div role="group" aria-label={filterLabel} className={styles.filters}>
            {options.map(key => (
              <button key={key} type="button" aria-pressed={domain === key} onClick={() => setDomain(key)}>
                {labels[key]}<span>{counts[key]}</span>
              </button>
            ))}
          </div>
          <select aria-label={filterLabel} value={domain} onChange={event => setDomain(event.target.value as Filter)}>
            {options.map(key => <option key={key} value={key}>{labels[key]} ({counts[key]})</option>)}
          </select>
          <label className={styles.search}>
            <Search size={17} aria-hidden />
            <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={query}
              onChange={event => setQuery(event.target.value)} />
          </label>
        </div>
      )}
      <p className="sr-only" role="status">{results.length} {en ? "results" : "hasil"}</p>
      <div className={styles.grid}>
        {results.map(item => <ResearchCard key={item.id} item={item} en={en} preview={!showFilters} paused={paused} />)}
      </div>
      {!results.length && (
        <div className="py-10 text-center">
          {skills.length ? (
            <>
              <p>{en ? "No matching topics." : "Tidak ada topik yang cocok."}</p>
              <button type="button" onClick={() => { setDomain("all"); setQuery(""); }} className="mt-3 underline underline-offset-4">
                {en ? "Show all topics" : "Tampilkan semua topik"}
              </button>
            </>
          ) : <p>{en ? "No topics published yet." : "Belum ada topik yang diterbitkan."}</p>}
        </div>
      )}
    </div>
  );
}
