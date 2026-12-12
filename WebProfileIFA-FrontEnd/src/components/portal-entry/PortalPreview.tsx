"use client";

import type { Locale } from "@/i18n/config";
import { BookOpen, Bot, CalendarDays, Check, Circle, ClipboardList, Eye, FileText, LayoutDashboard, MessageSquare, Pencil, RotateCcw, Send } from "lucide-react";
import { useState } from "react";
import styles from "./PortalEntry.module.css";

export type PortalKind = "supervision" | "advising" | "admin";

const prompts = [
  {
    icon: ClipboardList,
    id: ["Pengisian KRS", "Bagaimana cara mengisi KRS?", "Siapkan rencana studi, periksa prasyarat, lalu diskusikan pilihan mata kuliah dengan dosen wali."],
    en: ["Course registration", "How do I register for courses?", "Prepare your study plan, check prerequisites, and discuss your course choices with your academic advisor."],
  },
  {
    icon: CalendarDays,
    id: ["Jadwal perwalian", "Di mana saya melihat jadwal perwalian?", "Lihat kalender akademik dan pengumuman program studi. Konfirmasi waktu pertemuan dengan dosen wali."],
    en: ["Advising schedule", "Where can I find the advising schedule?", "Check the academic calendar and programme announcements. Confirm your meeting time with your advisor."],
  },
  {
    icon: BookOpen,
    id: ["Prasyarat mata kuliah", "Bagaimana cara cek prasyarat mata kuliah?", "Buka kurikulum program studi dan periksa prasyarat mata kuliah yang ingin diambil."],
    en: ["Course prerequisites", "How do I check course prerequisites?", "Open your programme curriculum and check the prerequisites for the course you plan to take."],
  },
];

export function PortalPreview({ kind, locale }: { kind: PortalKind; locale: Locale }) {
  const [replay, setReplay] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const en = locale === "en";
  const advisory = kind === "advising";
  const admin = kind === "admin";
  const title = advisory ? (en ? "Advising chat" : "Chat perwalian") :
    admin ? (en ? "Publishing workflow" : "Alur publikasi") :
      (en ? "Supervision overview" : "Ringkasan bimbingan");
  const Icon = advisory ? MessageSquare : admin ? FileText : LayoutDashboard;
  const conversation = selected === null ? null : prompts[selected][locale];

  return (
    <section className={styles.stage} aria-labelledby="portal-preview-title">
      <div className={styles.preview} data-ui>
        <header className={styles.previewHeader}>
          <div className={styles.previewTitle}>
            <Icon aria-hidden="true" />
            <h2 id="portal-preview-title">{title}</h2>
          </div>
          <button type="button" className={styles.replay} onClick={() => { setSelected(null); setReplay((value) => value + 1); }}>
            <RotateCcw aria-hidden="true" />
            <span>{en ? "Replay" : "Putar ulang"}</span>
          </button>
        </header>
        <div className={styles.card}>
          <p className={styles.sample}>{en ? "Preview · sample data" : "Pratinjau · data contoh"}</p>
          {advisory ? (
            <>
              <div className={styles.transcript} aria-live="polite">
                {conversation ? (
                  <div key={selected} className={styles.chatSequence}>
                    <p className={styles.question}>{conversation[1]}</p>
                    <div className={styles.message}><Bot aria-hidden="true" /><p>{conversation[2]}</p></div>
                  </div>
                ) : (
                  <div key={replay} className={`${styles.message} ${styles.chatSequence}`}>
                    <Bot aria-hidden="true" />
                    <p>{en ? "Hello! What would you like to know about academic advising this semester?" : "Halo! Apa yang ingin kamu ketahui tentang perwalian semester ini?"}</p>
                  </div>
                )}
              </div>
              <div className={styles.promptArea}>
                <h3>{en ? "Try a question" : "Coba pertanyaan"}</h3>
                <div className={styles.prompts}>
                  {prompts.map(({ icon: PromptIcon, ...copy }, index) => (
                    <button key={index} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                      <PromptIcon aria-hidden="true" />
                      <span>{copy[locale][0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : admin ? <PublishingPreview key={replay} en={en} /> : <SupervisionPreview key={replay} en={en} />}
        </div>
      </div>
    </section>
  );
}

function SupervisionPreview({ en }: { en: boolean }) {
  const steps = en ? ["Proposal", "Research", "Defence"] : ["Proposal", "Penelitian", "Sidang"];
  return (
    <div className={styles.summary}>
      <div className={styles.appointment}>
        <div className={styles.date} aria-hidden="true"><strong>02</strong><span>{en ? "Dec" : "Des"}</span></div>
        <div>
          <h3>{en ? "Next session" : "Jadwal berikutnya"}</h3>
          <p className={styles.value}><time dateTime="2026-12-02T10:00:00+07:00">{en ? "2 Dec, 10:00 WIB" : "2 Des, 10.00 WIB"}</time></p>
          <p>{en ? "Chapter 3 discussion" : "Diskusi Bab 3"}</p>
        </div>
      </div>
      <div className={styles.revision}>
        <FileText aria-hidden="true" />
        <div>
          <h3>{en ? "Revision notes" : "Catatan revisi"}</h3>
          <p className={styles.value}>{en ? "Clarify the testing method." : "Perjelas metode pengujian."}</p>
        </div>
      </div>
      <div className={styles.progress}>
        <h3>{en ? "Thesis progress" : "Progres tugas akhir"}</h3>
        <ol>
          {steps.map((step, index) => (
            <li key={step} aria-current={index === 1 ? "step" : undefined}>
              <span className={styles.stepMarker} aria-hidden="true">{index === 0 ? <Check /> : index === 1 ? <Circle /> : null}</span>
              <span>{step}</span>
              {index === 0 && <span className="sr-only"> {en ? "(completed)" : "(selesai)"}</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function PublishingPreview({ en }: { en: boolean }) {
  const steps = [
    { icon: Pencil, title: en ? "Draft" : "Draf", description: en ? "Write and edit the article." : "Tulis dan sunting artikel." },
    { icon: Eye, title: en ? "Preview" : "Pratinjau", description: en ? "Review the article as readers will see it." : "Periksa tampilan artikel sebelum tayang." },
    { icon: Send, title: en ? "Publish" : "Terbitkan", description: en ? "Make the article visible on the site." : "Tampilkan artikel di situs." },
  ];
  return (
    <div className={styles.publishing}>
      <h3>{en ? "Site article" : "Artikel situs"}</h3>
      <ol>
        {steps.map(({ icon: Icon, title, description }) => (
          <li key={title}>
            <span className={styles.workflowIcon}><Icon aria-hidden="true" /></span>
            <div><strong>{title}</strong><p>{description}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}
