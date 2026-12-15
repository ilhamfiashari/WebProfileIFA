"use client";

import { Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { maneuvers, type Move } from "./robot-maneuvers";
import { useRobotManeuvers } from "./use-robot-maneuvers";
import RobotEnergy from "./RobotEnergy";
import RobotWake from "./RobotWake";
import RobotHalo from "./RobotHalo";
import { useRobotJoints } from "./use-robot-joints";
import { useRobotFlight } from "./use-robot-flight";
import { setPanorama, type PanoramaSettings } from "./panorama-store";
import { studioAudio } from "./studio-audio";
import { createMascotVoicePlayer } from "./studio-mascot-voice";
import { robotGreeting, ROBOT_LINES, type RobotLocale } from "./studio-robot-speech";
import styles from "./WindowStudio.module.css";

/**
 * The desk robot pivots on its feet. In flight the limbs pivot separately
 * around the shoulder, hip and knee joints of the original photograph.
 */
export default function StudioRobot({ mode, running, locale, level }: { level: PanoramaSettings["robotLevel"]; mode: string; running: boolean; locale: RobotLocale }) {
  const robotRef = useRef<HTMLButtonElement>(null);
  const greet = useRef<(() => void) | null>(null);
  const [speech, setSpeech] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [landed, setLanded] = useState(false);
  if (level !== 3 && landed) setLanded(false);
  const pilot = level === 3 && mode !== "off";
  const flying = pilot && !landed;
  const speaking = speech !== null;
  const shadowRef = useRef<HTMLDivElement>(null);
  const { move, frame, play, cancel } = useRobotManeuvers(level, mode, speaking || landed);
  const pose = useRobotFlight(robotRef, pilot, flying, mode === "auto", frame, cancel);
  useRobotJoints(robotRef, pose, flying, mode !== "off", frame, shadowRef, level);
  const robotSound = useSyncExternalStore(studioAudio.subscribe, studioAudio.getRobotEnabled, () => false);
  const mascotVoice = useSyncExternalStore(
    studioAudio.subscribe,
    studioAudio.getMascotEnabled,
    () => false,
  );
  const queue = useRef<number[] | null>(null);
  const lastLine = useRef<number | null>(null);
  const voicePlayer = useRef<ReturnType<typeof createMascotVoicePlayer> | null>(null);
  const voiceTimer = useRef<number | null>(null);
  useEffect(() => {
    if (!mascotVoice) voicePlayer.current?.stop();
  }, [mascotVoice]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!speech) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        voicePlayer.current?.stop();
        setSpeech(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [speech]);

  useEffect(() => {
    // Some browsers populate the system voice list asynchronously.
    window.speechSynthesis?.getVoices();
    return () => {
      if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
      voicePlayer.current?.stop();
    };
  }, []);

  useEffect(() => {
    const robot = robotRef.current, scene = robot?.closest<HTMLElement>("[data-studio-theme]");
    if (!robot || !scene || !running || mode === "off" || move) return;
    const head = robot.querySelector<HTMLElement>("[data-robot-head]")!, arm = robot.querySelector<HTMLElement>("[data-robot-arm]")!;
    const lids = robot.querySelectorAll<HTMLElement>("[data-robot-eye]"), pupils = robot.querySelectorAll<HTMLElement>("[data-robot-pupil]");
    let following = false, greeting = false, release = 0;
    // Everything created here is reverted together when the studio pauses or unmounts.
    const rig = gsap.context(() => {
      gsap.set(head, { transformPerspective: 170 });
      const random = gsap.utils.random;
      const blink = () => gsap.to(lids, { scaleY: .1, duration: .07, ease: "power1.in", yoyo: true, repeat: 1 });
      const nextBlink = () => gsap.delayedCall(random(2.2, 6), () => { blink(); if (Math.random() < .2) gsap.delayedCall(.3, blink); nextBlink(); });
      // A glance: the eyes lead, the head follows, both come back after a pause.
      const nextGlance = () => gsap.delayedCall(random(3.5, 9), () => {
        if (!following && !greeting) {
          const side = random(-1, 1), hold = random(.8, 2.2);
          gsap.timeline()
            .to(pupils, { xPercent: side * 16, duration: .22, ease: "power2.out" })
            .to(head, { rotationY: side * 12, rotation: side * 2.5, duration: random(.55, .9), ease: "power2.inOut" }, .08)
            .to(pupils, { xPercent: 0, duration: .3, ease: "power2.inOut" }, `+=${hold}`)
            .to(head, { rotationY: 0, rotation: 0, duration: .8, ease: "power2.inOut" }, "<.05");
        }
        nextGlance();
      });
      nextBlink(); nextGlance();
      greet.current = () => {
        if (greeting) return;
        greeting = true;
        gsap.timeline({ onComplete: () => { greeting = false; } })
          // The arm swings from the shoulder joint; the nod is a short dip of the head.
          .to(arm, { rotation: -13, duration: .26, ease: "power2.out" })
          .to(arm, { rotation: 17, duration: .3, ease: "sine.inOut", yoyo: true, repeat: 4 })
          .to(arm, { rotation: 0, duration: .5, ease: "power2.inOut" })
          .to(head, { rotationX: -10, duration: .2, ease: "power2.out" }, .2)
          .to(head, { rotationX: 3, duration: .22, ease: "sine.inOut" })
          .to(head, { rotationX: 0, duration: .4, ease: "power2.out" });
      };
    }, robot);
    const turn = { yaw: gsap.quickTo(head, "rotationY", { duration: .55, ease: "power3.out" }), pitch: gsap.quickTo(head, "rotationX", { duration: .55, ease: "power3.out" }), roll: gsap.quickTo(head, "rotation", { duration: .7, ease: "power3.out" }), eyeX: gsap.quickTo(pupils, "xPercent", { duration: .22, ease: "power2.out" }), eyeY: gsap.quickTo(pupils, "yPercent", { duration: .22, ease: "power2.out" }) };
    const look = (x: number, y: number) => {
      // The eyes travel farther and faster than the head, within the socket.
      turn.eyeX(x * 18); turn.eyeY(y * 13);
      if (!greeting) { turn.yaw(x * 12); turn.pitch(-y * 7); turn.roll(x * 3); }
      robot.dataset.lookX = x.toFixed(3); robot.dataset.lookY = y.toFixed(3);
    };
    const rest = () => { if (following) { following = false; look(0, 0); robot.dataset.tracking = "false"; } };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!(event.target instanceof Node) || !scene.contains(event.target)) { rest(); return; }
      const bounds = scene.getBoundingClientRect(), position = robot.getBoundingClientRect();
      const cx = position.left + position.width * .53, cy = position.top + position.height * .19;
      following = true; robot.dataset.tracking = "true";
      look(Math.max(-1, Math.min(1, (event.clientX - cx) / (bounds.width * .4))), Math.max(-1, Math.min(1, (event.clientY - cy) / (bounds.height * .62))));
      // A still pointer stops holding its attention after a few seconds.
      window.clearTimeout(release); release = window.setTimeout(rest, 4000);
    };
    if (mode === "auto" && level !== 3) { window.addEventListener("pointermove", follow, { passive: true }); window.addEventListener("blur", rest); }
    return () => {
      window.clearTimeout(release); window.removeEventListener("pointermove", follow); window.removeEventListener("blur", rest);
      greet.current = null; gsap.killTweensOf([head, arm, ...lids, ...pupils]); rig.revert();
      gsap.set([head, arm, ...lids, ...pupils], { clearProps: "transform" });
      delete robot.dataset.tracking;
    };
  }, [running, mode, level, move]);
  const hello = () => {
    let line;
    if (!queue.current) {
      queue.current = [];
      line = robotGreeting(new Date().getHours());
    } else {
      if (!queue.current.length) {
        const shuffled = gsap.utils.shuffle(ROBOT_LINES.map((_, index) => index));
        if (shuffled.at(-1) === lastLine.current) shuffled.unshift(shuffled.pop()!);
        queue.current = shuffled;
      }
      const index = queue.current.pop()!;
      lastLine.current = index;
      line = ROBOT_LINES[index];
    }
    const text = line[locale === "en" ? 1 : 0];
    greet.current?.();
    setSpeech(text);
    const hideAfter = (ms: number) => {
      if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
      voiceTimer.current = window.setTimeout(() => setSpeech(null), ms);
    };

    // Respect default-muted setting: speak aloud only when mascot human voice is enabled.
    if (!studioAudio.getMascotEnabled()) {
      voicePlayer.current?.stop();
      hideAfter(2900 + text.length * 51);
      return;
    }

    if (!voicePlayer.current) voicePlayer.current = createMascotVoicePlayer();
    hideAfter(22000);
    voicePlayer.current.play(locale, text, {
      volume: 0.9,
      onStart: (durationMs) => hideAfter((durationMs ?? 2400 + text.length * 97) + 2600),
      onEnd: () => hideAfter(1800),
    });
    const nextIdx = queue.current.at(-1);
    const nextText = nextIdx !== undefined ? ROBOT_LINES[nextIdx]?.[locale === "en" ? 1 : 0] : null;
    if (nextText) voicePlayer.current.preload(locale, nextText);
  };
  const closeSpeech = () => {
    if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
    voicePlayer.current?.stop();
    setSpeech(null);
  };
  const en = locale === "en";
  const selectLevel = (robotLevel: PanoramaSettings["robotLevel"]) => {
    setPanorama({ robotLevel });
    closeSpeech();
    robotRef.current?.focus({ preventScroll: true });
  };
  const perform = (choice: Move, keyboard: boolean) => {
    closeSpeech();
    setLanded(false);
    play(choice);
    if (keyboard) robotRef.current?.focus({ preventScroll: true });
  };
  const interact = () => {
    if (move) cancel();
    if (pilot && running) {
      setLanded(flying);
      if (!flying) {
        closeSpeech();
        return;
      }
    }
    hello();
  };
  const label = pilot && running
    ? flying ? (en ? "Land the robot" : "Daratkan robot") : (en ? "Fly the robot" : "Terbangkan robot")
    : en ? "Say hello" : "Sapa robot";
  const levelSwitch = (
    <>
      {running && mode !== "off" && (
        <div className={styles.robotMoves} role="group" aria-label={en ? "Robot maneuvers" : "Manuver robot"}>
          <button type="button" className={styles.robotSound} aria-pressed={robotSound}
            data-robot-sound onClick={() => studioAudio.toggleRobot()}>
            {robotSound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            {en ? "Movement sound" : "Suara gerakan"}
          </button>
          {maneuvers[level].map(choice => (
            <button key={choice.id} type="button" data-robot-move={choice.id} onClick={event => perform(choice, event.detail === 0)}>
              {en ? choice.enName : choice.idName}
            </button>
          ))}
        </div>
      )}
      {level === 2 && (
        <button type="button" className={styles.robotLevelSwitch} data-robot-switch="3" onClick={() => selectLevel(3)}>
          {en ? "Level 3 · Take flight" : "Level 3 · Terbang"}
        </button>
      )}
      <button type="button" className={styles.robotLevelSwitch} data-robot-switch={level === 2 ? 1 : 2}
        onClick={() => selectLevel(level === 2 ? 1 : 2)}>
        {level === 2
          ? (en ? "Level 1 · Remove cape" : "Level 1 · Lepas jubah")
          : (en ? "Level 2 · Emerald cape" : "Level 2 · Jubah hijau")}
      </button>
    </>
  );
  return (
    <>
      {pilot && <RobotWake pose={pose} flying={flying} />}
      <div ref={shadowRef} className={styles.robotShadow} data-flying={flying} aria-hidden="true" />
      <button ref={robotRef} type="button" className={styles.robot} onClick={interact}
        data-studio-robot data-maneuver={move?.id} data-level={level} data-flying={flying} data-speaking={speaking}
        aria-label={`Robot level ${level} · ${label}`} title={label}>
        {level === 3 && <RobotHalo pose={pose} flying={flying} />}
        {level === 2 && <i data-robot-cape className={styles.robotCape} aria-hidden="true" />}
        <i className={styles.robotFarLeg} data-joint="hip">
          <span className={styles.robotThigh} />
          <i className={styles.robotKnee} data-joint="knee">
            <span className={styles.robotShin} />
            <span className={styles.robotFoot} data-joint="farAnkle" />
          </i>
        </i>
        <i className={styles.robotNearLeg} data-joint="stride">
          <span className={styles.robotNearThigh} />
          <i className={styles.robotNearKnee} data-joint="bend">
            <span className={styles.robotNearShin} />
            <span className={styles.robotNearFoot} data-joint="nearAnkle" />
          </i>
        </i>
        <i className={styles.robotTorso} data-robot-torso>
          <i className={styles.robotFarArm} data-joint="reach">
            <span className={styles.robotUpperArm} />
            <i className={styles.robotFarElbow} data-joint="elbow">
              <span className={styles.robotLowerArm} />
              <span className={styles.robotFarHand} data-joint="farWrist" />
            </i>
          </i>
          <span className={styles.robotBody} />
          {level >= 2 && <i className={styles.robotMantle} aria-hidden="true" />}
          <span className={styles.robotHead} data-robot-head>
            <i className={styles.robotSocket} data-eye="left"><i className={styles.robotEye} data-robot-eye><i className={styles.robotPupil} data-robot-pupil /></i></i>
            <i className={styles.robotSocket} data-eye="right"><i className={styles.robotEye} data-robot-eye><i className={styles.robotPupil} data-robot-pupil /></i></i>
          </span>
          <i className={styles.robotShoulder} data-joint="shoulder">
            <span className={styles.robotArm} />
            <i className={styles.robotForearm} data-joint="palm" data-robot-arm>
              <span className={styles.robotNearLowerArm} />
              <i className={styles.robotWrist} data-joint="wrist">
                <span className={styles.robotHand} />
                {flying && <i className={styles.palmRing} aria-hidden="true" />}
              </i>
            </i>
          </i>
        </i>
        {move && level > 1 && <RobotEnergy frame={frame} flying={flying} />}
      </button>
      {speech && !isMobile && (
        <div className={styles.robotSpeech} data-ui>
          <div className={styles.panelHeader}>
            <strong>IFA Robot</strong>
            <button type="button" className={styles.panelClose} aria-label={en ? "Close message" : "Tutup pesan"}
              onClick={closeSpeech}><X size={16} aria-hidden /></button>
          </div>
          <p role="status">{speech}</p>
          {levelSwitch}
        </div>
      )}
      {speech && isMobile && typeof document !== "undefined" && createPortal(
        <div
          className={styles.robotSpeechBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSpeech();
          }}
        >
          <div
            className={styles.robotSpeechModal}
            role="dialog"
            aria-modal="true"
            aria-label={locale === "en" ? "Robot greeting" : "Sapaan robot"}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className={styles.robotSpeechHead}>
              <strong>IFA Robot</strong>
              <button
                type="button"
                className={styles.robotSpeechClose}
                aria-label={locale === "en" ? "Close message" : "Tutup pesan"}
                onClick={closeSpeech}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p role="status">{speech}</p>
            {levelSwitch}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
