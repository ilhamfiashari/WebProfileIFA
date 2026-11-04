"use client";

import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { CrtController, type CrtMeta, type CrtTone, crtGlassPolygon } from "./crt-renderer";
import type { FrameClock } from "./render-clock";
import styles from "./StudioCrt.module.css";
import { emitStudioEvent } from "./studio-events";
import { MAX_TERMINAL_INPUT, type StudioTerminal, type TermLine } from "./studio-terminal";

const glassClip = crtGlassPolygon();
const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

/**
 * The photographed CRT's glass, brought to life. The screen is a button that
 * opens the large terminal; everything it shows is drawn by {@link CrtController}
 * on the studio's shared clock.
 */
export function CrtScreen({
  clock,
  terminal,
  meta,
  powerOn,
  tone,
  night,
  ambient,
  reducedMotion,
  label,
  onOpen,
}: {
  clock: FrameClock;
  terminal: StudioTerminal;
  meta: CrtMeta;
  powerOn: boolean;
  tone: CrtTone;
  night: boolean;
  /** Room-light reflection on the glass, 0..1 (brighter plates reflect more). */
  ambient: number;
  reducedMotion: boolean;
  label: string;
  onOpen: () => void;
}) {
  const screen = useRef<HTMLButtonElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const textCanvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<CrtController | null>(null);
  const firstPower = useRef(true);

  useEffect(() => {
    if (!screen.current || !glCanvas.current || !textCanvas.current) return;
    let crt: CrtController;
    try {
      crt = new CrtController({
        container: screen.current,
        glCanvas: glCanvas.current,
        textCanvas: textCanvas.current,
        clock,
        terminal,
      });
    } catch {
      return;
    }
    controller.current = crt;
    const unsubscribe = terminal.subscribe(() => crt.invalidate());
    return () => {
      unsubscribe();
      crt.dispose();
      controller.current = null;
    };
  }, [clock, terminal]);

  const { id, title, number, lab, onAir, caption } = meta;
  useEffect(() => {
    controller.current?.setMeta({ id, title, number, lab, onAir, caption }, true);
  }, [id, title, number, lab, onAir, caption]);
  useEffect(() => controller.current?.setTone(tone), [tone]);
  useEffect(() => controller.current?.setMotion(!reducedMotion), [reducedMotion]);
  useEffect(() => controller.current?.setAmbient(ambient), [ambient]);
  useEffect(() => {
    controller.current?.setPower(powerOn);
    if (firstPower.current) {
      firstPower.current = false;
      return;
    }
    if (powerOn) terminal.reboot(clock.isRunning && !reducedMotion);
    emitStudioEvent("power", { on: powerOn });
  }, [powerOn, terminal, clock, reducedMotion]);

  return (
    <>
      <span
        className={styles.spill}
        data-power={powerOn ? "on" : "off"}
        data-tone={tone}
        data-night={night}
        aria-hidden="true"
      />
      <button
        ref={screen}
        type="button"
        className={styles.screen}
        style={{ clipPath: glassClip }}
        data-power={powerOn ? "on" : "off"}
        data-tone={tone}
        aria-label={label}
        onClick={onOpen}
      >
        <canvas ref={glCanvas} className={styles.glCanvas} aria-hidden="true" />
        <canvas ref={textCanvas} className={styles.textCanvas} aria-hidden="true" />
      </button>
      <span className={styles.focusRing} aria-hidden="true" />
    </>
  );
}

function CodePractice({ ui, onBack }: { ui: StudioCopy["ui"]; onBack: () => void }) {
  const id = useId();
  const [code, setCode] = useState(
    "const minLength = 12;\nconst secure = password.length >= minLength && mfa;",
  );
  const [result, setResult] = useState("");
  // Pattern-checks the edited rule; the text is never evaluated.
  const run = () => {
    const match = code.match(/const\s+minLength\s*=\s*(\d+)\s*;/);
    if (!match || !code.includes("password.length >= minLength && mfa")) {
      setResult(ui.codeCheck);
      return;
    }
    const threshold = Number(match[1]);
    if (threshold > 128) {
      setResult(ui.codeLimit);
      return;
    }
    const weak = "Sandi123".length < threshold;
    const strong = "SiberAman2026!".length >= threshold;
    setResult(
      fill(ui.codeResult, {
        weak: weak ? `${ui.rejected} ✓` : `${ui.passed} ✕`,
        strong: strong ? `${ui.passed} ✓` : `${ui.rejected} ✕`,
      }),
    );
  };
  return (
    <div className={styles.code}>
      <div className={styles.codeHead}>
        <strong>{ui.codeTitle}</strong>
        <button type="button" onClick={onBack}>
          {ui.codeBack}
        </button>
      </div>
      <label htmlFor={`${id}-code`} className={styles.srOnly}>
        {ui.codeLabel}
      </label>
      <textarea
        id={`${id}-code`}
        maxLength={512}
        spellCheck={false}
        value={code}
        onChange={(event) => setCode(event.target.value.slice(0, 512))}
      />
      <div className={styles.codeFoot}>
        <button type="button" onClick={run}>
          {ui.codeRun} <ArrowRight aria-hidden="true" />
        </button>
        <span aria-live="polite">{result || ui.codeHint}</span>
      </div>
    </div>
  );
}

const lineClass: Partial<Record<TermLine["kind"], string>> = {
  cmd: styles.lineCmd,
  ok: styles.lineOk,
  warn: styles.lineWarn,
  dim: styles.lineDim,
};

/**
 * The large terminal: a native modal dialog (focus stays inside, Esc closes,
 * focus returns to the opener). Its log mirrors the CRT buffer and is patched
 * from the shared clock, never through per-frame React state.
 */
export function CrtTerminalDialog({
  open,
  onClose,
  terminal,
  clock,
  ui,
  meta,
  index,
  count,
  onChannel,
  tone,
}: {
  open: boolean;
  onClose: () => void;
  terminal: StudioTerminal;
  clock: FrameClock;
  ui: StudioCopy["ui"];
  meta: CrtMeta;
  index: number;
  count: number;
  onChannel: (index: number) => void;
  tone: CrtTone;
}) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<"terminal" | "code">("terminal");
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current = document.activeElement;
      element.showModal();
      input.current?.focus();
    } else if (!open && element.open) element.close();
  }, [open]);

  // Patch the log DOM whenever the shared buffer moves.
  useEffect(() => {
    if (!open) return;
    let seen = -1;
    const spans: HTMLSpanElement[] = [];
    let live: HTMLSpanElement | null = null;
    const paint = () => {
      const root = log.current;
      if (!root || terminal.version === seen) return;
      seen = terminal.version;
      const view = terminal.view();
      const lines = view.lines.slice(-120);
      const nearBottom = root.scrollHeight - root.scrollTop - root.clientHeight < 40;
      lines.forEach((line, i) => {
        let span = spans[i];
        if (!span) {
          span = document.createElement("span");
          spans[i] = span;
          root.insertBefore(span, live);
        }
        if (span.textContent !== line.text) span.textContent = line.text;
        const className = lineClass[line.kind] ?? "";
        if (span.className !== className) span.className = className;
      });
      for (const extra of spans.splice(lines.length)) extra.remove();
      if (!live) {
        live = document.createElement("span");
        root.appendChild(live);
      }
      live.className = `${styles.lineCmd} ${styles.live}`;
      // The dialog's own input is the visitor's prompt; only auto-typing is echoed.
      const echo =
        view.live !== null &&
        terminal.channel !== "terminal" &&
        !terminal.draft &&
        view.live !== "$ ";
      live.textContent = echo ? view.live : "";
      live.hidden = !echo;
      if (nearBottom) root.scrollTop = root.scrollHeight;
    };
    paint();
    const removeStage = clock.add(30, paint);
    const unsubscribe = terminal.subscribe(paint);
    return () => {
      removeStage();
      unsubscribe();
      for (const span of spans) span.remove();
      live?.remove();
    };
  }, [open, terminal, clock]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const before = terminal.view().lines.length;
    const effect = terminal.submit(value);
    setValue("");
    const added = terminal
      .view()
      .lines.slice(before)
      .map((line) => line.text);
    setAnnouncement(added.slice(1).join(". "));
    if (effect.code) setMode("code");
    if (effect.channel !== undefined) onChannel(effect.channel);
    if (effect.close || effect.navigate) dialog.current?.close();
    if (effect.navigate) router.push(effect.navigate);
  };

  const keyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const next = terminal.historyStep(event.key === "ArrowUp" ? -1 : 1);
      if (next === null) return;
      event.preventDefault();
      setValue(next);
      terminal.setDraft(next);
    } else if (event.key === "Tab" && !event.shiftKey) {
      const completed = terminal.complete(value);
      if (completed === value) return;
      event.preventDefault();
      setValue(completed);
      terminal.setDraft(completed);
    }
  };

  const titleId = `${id}-title`;
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-tone={tone}
      aria-labelledby={titleId}
      onClose={() => {
        terminal.setDraft("");
        setValue("");
        setMode("terminal");
        onClose();
        const target = opener.current;
        if (target instanceof HTMLElement && target.isConnected && target !== document.body)
          target.focus();
        else if (
          document.activeElement instanceof HTMLElement &&
          dialog.current?.contains(document.activeElement)
        )
          document.activeElement.blur();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className={styles.tube}>
        <header className={styles.dialogHead}>
          <span className={styles.dialogLab}>
            <i aria-hidden="true" />
            {meta.lab}
          </span>
          <h2 id={titleId}>{fill(ui.dialogTitle, { title: meta.title })}</h2>
          <div className={styles.dialogTools}>
            <button
              type="button"
              onClick={() => onChannel((index - 1 + count) % count)}
              aria-label={ui.previous}
              title={ui.previous}
              disabled={count < 2}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <span>
              CH {meta.number} / {String(count).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => onChannel((index + 1) % count)}
              aria-label={ui.next}
              title={ui.next}
              disabled={count < 2}
            >
              <ChevronRight aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.close}
              onClick={() => dialog.current?.close()}
              aria-label={ui.close}
              title={ui.close}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </header>
        {mode === "code" ? (
          <CodePractice ui={ui} onBack={() => setMode("terminal")} />
        ) : (
          <>
            <div
              ref={log}
              className={styles.log}
              role="log"
              aria-label={ui.outputLabel}
              aria-live="off"
              tabIndex={-1}
            />
            <form className={styles.prompt} onSubmit={submit}>
              <label htmlFor={`${id}-input`} className={styles.srOnly}>
                {ui.inputLabel}
              </label>
              <span aria-hidden="true">$</span>
              <input
                ref={input}
                id={`${id}-input`}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={MAX_TERMINAL_INPUT}
                placeholder={ui.placeholder}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  terminal.setDraft(event.target.value);
                }}
                onKeyDown={keyDown}
              />
              <button type="submit" aria-label={ui.run} title={ui.run}>
                <ArrowRight aria-hidden="true" />
              </button>
            </form>
          </>
        )}
        <footer className={styles.dialogFoot}>
          <span>{ui.hint}</span>
          <span>{ui.dialogNote}</span>
        </footer>
        <p className={styles.srOnly} aria-live="polite">
          {announcement}
        </p>
      </div>
    </dialog>
  );
}
