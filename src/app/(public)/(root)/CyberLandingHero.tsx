"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Network,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "../_components/common/theme-provider";

import styles from "./CyberLandingHero.module.css";

type ChannelId = "cyber" | "software" | "network" | "crypto" | "research" | "insights";
type Channel = {
  id: ChannelId;
  title: string;
  detail: string;
  screenDetail: string;
  href: string;
  icon: typeof ShieldCheck;
};
type ScreenReveal = {
  key: string;
  phase: "tuning" | "typing" | "done";
  characters: number;
};

// Illustrative, read-only output using documentation-only addresses and a real SHA-256 digest.
const terminalSessions: Record<ChannelId, string[]> = {
  cyber: ["$ nmap -sV 192.0.2.10", "PORT     STATE   SERVICE", "443/tcp  open    https", "tls: certificate verified", "status: review complete"],
  software: ["$ npm audit --omit=dev", "checking dependency tree...", "0 known vulnerabilities", "$ git status --short", "working tree clean"],
  network: ["$ ip route | head -1", "default via 192.168.1.1 dev eth0", "$ ping -c 2 192.168.1.1", "2 packets transmitted", "2 received · 0% loss"],
  crypto: ["$ printf IFA | sha256sum", "bec413694542bb60", "f9a221b16cbf2d44", "b3800479241b2003", "6369a58435649755"],
  research: ["$ git log --oneline -3", "a14f02c research prototype", "7bc91de peer review", "$ make test", "tests passed · ready to explore"],
  insights: ["$ ls notes/", "security-by-design.md", "network-observability.md", "$ cat notes/README.md", "ideas · research · teaching"],
};

const panelLabels: Record<ChannelId, string> = {
  cyber: "SIBER",
  software: "KODE",
  network: "NET",
  crypto: "HASH",
  research: "RISET",
  insights: "ARTIKEL",
};

type Props = {
  locale: "id" | "en";
  visible: {
    courses: boolean;
    skills: boolean;
    projects: boolean;
    blogs: boolean;
    contact: boolean;
  };
};

const content = {
  id: {
    lead: "Menghubungkan Riset, Teknologi, dan Inovasi.",
    description: "Dosen Program Studi Teknik Informatika, Institut Teknologi Sumatera (ITERA), dengan fokus pada penelitian dan pengembangan di bidang Keamanan Siber, Internet of Things (IoT), Teknologi Web/Mobile, dan Kecerdasan Buatan.",
    explore: "Jelajahi kanal",
    contact: "Hubungi saya",
    channelPrompt: "PILIH KANAL UNTUK MENJELAJAHI",
    changeChannel: "Ganti kanal",
    previous: "Kanal sebelumnya",
    next: "Kanal berikutnya",
    open: "Buka materi",
    onAir: "SEDANG TAYANG",
    screenCaption: "IDE · RISET · PENGAJARAN",
    channels: [
      {
        id: "cyber",
        title: "Keamanan Siber",
        detail: "Memahami pertahanan dunia digital.",
        screenDetail: "Memahami ancaman. Membangun pertahanan.",
        href: "/courses",
        icon: ShieldCheck,
      },
      {
        id: "software",
        title: "Perangkat Lunak Aman",
        detail: "Keamanan sejak baris pertama kode.",
        screenDetail: "Keamanan dimulai dari desain dan kode.",
        href: "/courses/keamanan-dalam-perangkat-lunak",
        icon: Code2,
      },
      {
        id: "network",
        title: "Jaringan & IoT",
        detail: "Koneksi cerdas yang terlindungi.",
        screenDetail: "Menjaga setiap koneksi tetap tepercaya.",
        href: "/skills",
        icon: Network,
      },
      {
        id: "crypto",
        title: "Kriptografi",
        detail: "Melindungi data melalui prinsip enkripsi.",
        screenDetail: "Menjaga kerahasiaan dan integritas data.",
        href: "/courses",
        icon: KeyRound,
      },
      {
        id: "research",
        title: "Riset & Proyek",
        detail: "Dari ide menuju solusi nyata.",
        screenDetail: "Eksplorasi teknologi yang berdampak.",
        href: "/projects",
        icon: Fingerprint,
      },
      {
        id: "insights",
        title: "Tulisan & Wawasan",
        detail: "Gagasan tentang dunia digital.",
        screenDetail: "Berbagi pengetahuan dan perspektif.",
        href: "/blogs",
        icon: LockKeyhole,
      },
    ] satisfies Channel[],
  },
  en: {
    lead: "Connecting Research, Technology, and Innovation.",
    description: "Lecturer in the Informatics Engineering Program at Institut Teknologi Sumatera (ITERA), focused on research and development in Cybersecurity, the Internet of Things (IoT), Web/Mobile Technologies, and Artificial Intelligence.",
    explore: "Explore channels",
    contact: "Get in touch",
    channelPrompt: "CHOOSE A CHANNEL TO EXPLORE",
    changeChannel: "Change channel",
    previous: "Previous channel",
    next: "Next channel",
    open: "Explore topic",
    onAir: "ON AIR",
    screenCaption: "IDEAS · RESEARCH · TEACHING",
    channels: [
      {
        id: "cyber",
        title: "Cybersecurity",
        detail: "Understanding digital defense.",
        screenDetail: "Understand threats. Build defenses.",
        href: "/courses",
        icon: ShieldCheck,
      },
      {
        id: "software",
        title: "Secure Software",
        detail: "Security from the first line of code.",
        screenDetail: "Security starts in design and code.",
        href: "/courses/keamanan-dalam-perangkat-lunak",
        icon: Code2,
      },
      {
        id: "network",
        title: "Networks & IoT",
        detail: "Protecting smart connections.",
        screenDetail: "Keeping every connection trustworthy.",
        href: "/skills",
        icon: Network,
      },
      {
        id: "crypto",
        title: "Cryptography",
        detail: "Protecting data through encryption.",
        screenDetail: "Preserving data privacy and integrity.",
        href: "/courses",
        icon: KeyRound,
      },
      {
        id: "research",
        title: "Research & Projects",
        detail: "From ideas to real solutions.",
        screenDetail: "Exploring technology with impact.",
        href: "/projects",
        icon: Fingerprint,
      },
      {
        id: "insights",
        title: "Writing & Ideas",
        detail: "Perspectives on the digital world.",
        screenDetail: "Sharing knowledge and perspective.",
        href: "/blogs",
        icon: LockKeyhole,
      },
    ] satisfies Channel[],
  },
};

export function CyberLandingHero({ locale, visible }: Props) {
  const { resolvedTheme } = useTheme();
  const nightMode = resolvedTheme === "dark" || resolvedTheme === "cyberpunk" || resolvedTheme === "synthwave";
  const copy = content[locale];
  const channels = copy.channels.filter((channel) => {
    if (channel.id === "cyber" || channel.id === "software" || channel.id === "crypto") return visible.courses;
    if (channel.id === "network") return visible.skills;
    if (channel.id === "research") return visible.projects;
    return visible.blogs;
  });
  const hasVisibleChannels = channels.length > 0;
  const availableChannels = channels.length > 0 ? channels : copy.channels.slice(0, 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dialTurns, setDialTurns] = useState(0);
  const [leadChars, setLeadChars] = useState(0);
  const [reveal, setReveal] = useState<ScreenReveal>({
    key: "",
    phase: "tuning",
    characters: 0,
  });
  const active = availableChannels[activeIndex % availableChannels.length];
  const ActiveIcon = active.icon;
  const screenKey = `${locale}-${active.id}`;
  const terminalText = terminalSessions[active.id].join("\n");
  const screenReveal = reveal.key === screenKey
    ? reveal
    : { key: screenKey, phase: "tuning" as const, characters: 0 };
  const visibleTerminalLines = terminalSessions[active.id].map((line, index) => {
    const offset = terminalSessions[active.id]
      .slice(0, index)
      .reduce((total, previous) => total + previous.length + 1, 0);
    return line.slice(0, Math.max(0, screenReveal.characters - offset));
  });

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setLeadChars(copy.lead.length);
      return;
    }
    setLeadChars(0);
    let count = 0;
    let interval: number | undefined;
    const delay = window.setTimeout(() => {
      interval = window.setInterval(() => {
        count += 1;
        setLeadChars(count);
        if (count >= copy.lead.length) window.clearInterval(interval);
      }, 43);
    }, 560);
    return () => {
      window.clearTimeout(delay);
      window.clearInterval(interval);
    };
  }, [copy.lead, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      setReveal({ key: screenKey, phase: "done", characters: terminalText.length });
      return;
    }

    setReveal({ key: screenKey, phase: "tuning", characters: 0 });
    let position = 0;
    let timer: number;
    const typeNext = () => {
      position = Math.min(position + 2, terminalText.length);
      const complete = position === terminalText.length;
      setReveal({ key: screenKey, phase: complete ? "done" : "typing", characters: position });
      if (!complete) timer = window.setTimeout(typeNext, terminalText[position - 1] === "\n" ? 180 : 36);
    };
    timer = window.setTimeout(typeNext, 820);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, screenKey, terminalText]);

  useEffect(() => {
    if (paused || reducedMotion || availableChannels.length < 2)
      return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % availableChannels.length);
      setDialTurns((turns) => turns + 1);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [availableChannels.length, paused, reducedMotion]);

  const change = (direction: number) => {
    setActiveIndex((index) =>
      (index + direction + availableChannels.length) % availableChannels.length,
    );
    setDialTurns((turns) => turns + direction);
  };

  const selectChannel = (index: number) => {
    if (index === activeIndex) return;
    setDialTurns((turns) => turns + (index > activeIndex ? 1 : -1));
    setActiveIndex(index);
  };

  return (
    <section
      className={styles.hero}
      data-channel={active.id}
      data-night={nightMode}
      data-paused={paused}
      aria-label={locale === "id" ? "Beranda keamanan siber" : "Cybersecurity homepage"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className={styles.ambient} aria-hidden="true" />
      <div className={styles.intro}>
        <Image className={styles.brandLogo} src="/images/logo.png" width={965} height={400} priority alt="IFA" />
        <h1 className={styles.lead}>
          <span className={styles.srOnly}>{copy.lead}</span>
          <span aria-hidden="true">{copy.lead.slice(0, leadChars)}</span>
          <span className={styles.leadCursor} aria-hidden="true" />
        </h1>
        <p className={styles.description}>{copy.description}</p>
        <div className={styles.actions}>
          <a className={styles.primaryAction} href="#cyber-channels">
            <ArrowRight size={17} aria-hidden="true" /> {copy.explore}
          </a>
          {visible.contact && (
            <Link className={styles.secondaryAction} href="/contact">
              {copy.contact} <ArrowDownRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <div className={styles.artwork} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()}>
        <div
          role="img"
          aria-label={locale === "id" ? "Meja kerja komputer retro dengan lampu, buku, globe, dan mikrokontroler" : "Retro computer workstation with lamp, books, globe, and microcontroller"}
          className={styles.artImage}
          style={{ backgroundImage: `url(${nightMode ? "/images/home/cyber-workstation-night.webp" : "/images/home/cyber-workstation-day.webp"})` }}
        />
        <span className={styles.lampGlow} aria-hidden="true" />
        <span className={styles.lampBulb} aria-hidden="true" />
        <span className={styles.lampBeam} aria-hidden="true" />
        <span className={styles.lampPool} aria-hidden="true" />
        <span className={styles.lampShadow} aria-hidden="true" />
        <span className={styles.keyboardLight} aria-hidden="true" />
        <span className={styles.globeGlow} aria-hidden="true" />
        <span className={styles.globeSweep} aria-hidden="true" />
        <svg className={styles.transmission} viewBox="0 0 1536 1024" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.transmissionTrack} d="M228 766 C197 766 190 751 195 735 C203 707 250 706 303 696 C352 688 396 683 425 681" />
          <path className={styles.transmissionPulse} d="M228 766 C197 766 190 751 195 735 C203 707 250 706 303 696 C352 688 396 683 425 681" />
        </svg>
        <span className={styles.boardLight} aria-hidden="true" />
        <span className={styles.connectorLight} aria-hidden="true" />
        <div className={styles.screen} data-phase={screenReveal.phase}>
          <span className={styles.srOnly} aria-live={paused ? "polite" : "off"} aria-atomic="true">
            {active.title}. {active.screenDetail}
          </span>
          <div key={screenKey} className={styles.screenFrame}>
            <div className={styles.screenTop}>
              <span><span className={styles.liveDot} /> IFA / LAB · DEMO</span>
              <span>CH / {String(activeIndex + 1).padStart(2, "0")}</span>
            </div>
            <div className={styles.screenBody}>
              <div className={styles.screenHeading}><ActiveIcon aria-hidden="true" /><strong>{active.title}</strong><span>{copy.onAir}</span></div>
              <div className={styles.terminal} aria-hidden="true">
                {terminalSessions[active.id].map((line, index) => {
                  return <span key={`${active.id}-${index}`} className={line.startsWith("$") ? styles.terminalCommand : undefined}>{visibleTerminalLines[index] || "\u00a0"}</span>;
                })}
                <span className={styles.typeCursor} />
              </div>
            </div>
            <div className={styles.screenBottom}>
              <span>{copy.screenCaption}</span>
              {hasVisibleChannels && <Link href={active.href} className={styles.screenLink} aria-label={`${copy.open}: ${active.title}`} title={`${copy.open}: ${active.title}`}><ArrowRight size={11} aria-hidden="true" /></Link>}
              <span className={styles.signalBars} aria-hidden="true"><i /><i /><i /><i /></span>
            </div>
          </div>
          <span className={styles.screenTuning} aria-hidden="true" />
          <div className={styles.bootPrompt} aria-hidden="true">
            <span>IFA / SECURE SHELL</span>
            <span>$ boot --defensive</span>
            <span>[ok] firewall online</span>
            <span>[ok] encryption ready</span>
          </div>
        </div>
        <span className={styles.channelNumber} aria-hidden="true">CH {String(activeIndex + 1).padStart(2, "0")}/{String(availableChannels.length).padStart(2, "0")}</span>
        <div className={styles.dialAssembly} role="group" aria-label={copy.changeChannel}>
          <span className={styles.dialRotor} style={{ transform: `rotate(${dialTurns * 52}deg)` }} aria-hidden="true" />
          <button type="button" onClick={() => change(-1)} aria-label={copy.previous} title={copy.previous} disabled={availableChannels.length < 2}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => change(1)} aria-label={copy.next} title={copy.next} disabled={availableChannels.length < 2}><ChevronRight aria-hidden="true" /></button>
        </div>
        <div className={styles.panelMenu} role="group" aria-label={copy.channelPrompt}>
          {availableChannels.map((channel, index) => (
            <button
              key={`panel-${channel.id}`}
              type="button"
              className={activeIndex === index ? styles.panelMenuActive : undefined}
              onClick={() => selectChannel(index)}
              aria-label={`${channel.title} · ${String(index + 1).padStart(2, "0")}`}
              aria-pressed={activeIndex === index}
              title={channel.title}
            >
              <span aria-hidden="true" />{panelLabels[channel.id]}
            </button>
          ))}
        </div>
      </div>

      <section className={styles.mobileTerminal} aria-label={`${active.title} · demo terminal`}>
        <header className={styles.mobileTerminalHead}>
          <ActiveIcon size={17} aria-hidden="true" />
          <strong>{active.title}</strong>
          <span>IFA / DEMO</span>
        </header>
        <div className={styles.mobileTerminalBody} aria-live={paused ? "polite" : "off"}>
          {terminalSessions[active.id].map((line, index) => (
            <span key={`mobile-${active.id}-${index}`} className={line.startsWith("$") ? styles.terminalCommand : undefined}>{visibleTerminalLines[index] || "\u00a0"}</span>
          ))}
        </div>
      </section>

      <div className={styles.channelSection} id="cyber-channels">
        <div className={styles.channelHeader}>
          <span><span className={styles.headerLine} />{copy.channelPrompt}</span>
          <div className={styles.pager}>
            <button type="button" onClick={() => change(-1)} aria-label={copy.previous} disabled={availableChannels.length < 2}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <span>{String(activeIndex + 1).padStart(2, "0")} / {String(availableChannels.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => change(1)} aria-label={copy.next} disabled={availableChannels.length < 2}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className={styles.channelList}>
          {availableChannels.map((channel, index) => {
            const Icon = channel.icon;
            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={activeIndex === index}
                className={`${styles.channelCard} ${activeIndex === index ? styles.channelCardActive : ""}`}
                onClick={() => selectChannel(index)}
              >
                <span className={styles.cardIcon}><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className={styles.cardText}>
                  <small>{String(index + 1).padStart(2, "0")} / CHANNEL</small>
                  <strong>{channel.title}</strong>
                  <span>{channel.detail}</span>
                </span>
                <ArrowRight className={styles.cardArrow} size={17} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        {hasVisibleChannels && (
          <Link className={styles.mobileOpen} href={active.href}>
            {copy.open}: {active.title} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}
