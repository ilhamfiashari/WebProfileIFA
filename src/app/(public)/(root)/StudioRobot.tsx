"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import styles from "./WindowStudio.module.css";

type Locale = "id" | "en";
// What the robot says when clicked: [Indonesian, English]. The first click greets by the hour, then it works through these in a shuffled order.
const LINES: [string, string][] = [
  ["Halo! Saya robot IFA. Selamat datang di ruang kerja Ilham Firman Ashari.", "Hello! I am the IFA robot. Welcome to Ilham Firman Ashari's workspace."],
  ["Klik layar laptop itu. Tampilannya bisa diperbesar, dan ada terminal yang bisa dicoba.", "Click the laptop screen. It opens large, with a terminal you can try."],
  ["Keyboard di depan bisa ganti warna. Klik saja tombol-tombolnya.", "The keyboard changes colour. Just click its keys."],
  ["Lampu meja bisa dinyalakan, diredupkan, dan diganti warnanya.", "The desk lamp can be switched, dimmed and recoloured."],
  ["Coba geser mouse di alasnya. Tombol panah juga bisa.", "Try sliding the mouse on its mat. The arrow keys work too."],
  ["Pemandangan di jendela mengikuti waktu dan cuaca setempat.", "The view in the window follows your local time and weather."],
  ["Lihat sungainya. Sesekali ada kereta melintas di jembatan.", "Watch the river. Now and then a train crosses the bridge."],
  ["Di terminal, ketik help untuk melihat perintahnya.", "In the terminal, type help to see its commands."],
  ["Ilham Firman Ashari mengajar Teknik Informatika di ITERA.", "Ilham Firman Ashari teaches Informatics at ITERA."],
  ["Topik di sini: keamanan siber, IoT, dan kecerdasan buatan.", "The topics here: cybersecurity, IoT and artificial intelligence."],
  ["Kata sandi yang baik itu panjang, unik, dan tidak dipakai ulang.", "A good password is long, unique and never reused."],
  ["Aktifkan verifikasi dua langkah. Itu menghentikan banyak pembobolan akun.", "Turn on two-step verification. It stops many account break-ins."],
  ["Perbarui perangkat secara rutin. Itu kebiasaan keamanan yang paling mudah.", "Update your devices regularly. It is the easiest security habit."],
  ["Jangan asal klik tautan. Periksa dulu alamatnya.", "Do not click links blindly. Check the address first."],
  ["Steganografi menyembunyikan pesan di dalam gambar. Ada demonya di laptop.", "Steganography hides a message inside an image. The laptop has a demo."],
  ["Perangkat IoT juga komputer. Ganti kata sandi bawaannya.", "IoT devices are computers too. Change their default passwords."],
  ["Cadangkan data penting. Dua salinan lebih baik daripada satu.", "Back up what matters. Two copies beat one."],
  ["Kopinya masih hangat. Jangan lupa istirahat sebentar.", "The coffee is still warm. Remember to take a short break."],
  ["Kalau butuh tenang, tombol jeda menghentikan semua animasi.", "If you want calm, the pause button stops every animation."],
  ["Senang kamu mampir. Jelajahi profilnya lewat tombol di sebelah kiri.", "Glad you stopped by. Explore the profile with the button on the left."],
  ["Belajar itu maraton, bukan sprint. Pelan tapi rutin.", "Learning is a marathon, not a sprint. Slow and steady."],
  ["Saya tidak pernah tidur. Tapi sesekali saya berkedip.", "I never sleep. I do blink now and then."],
];
const hourly = (hour: number): [string, string] => hour < 11 ? ["Selamat pagi! Saya robot IFA. Semoga harimu lancar.", "Good morning! I am the IFA robot. Have a smooth day."]
  : hour < 15 ? ["Selamat siang! Saya robot IFA. Sudah makan siang?", "Good afternoon! I am the IFA robot. Had lunch yet?"]
  : hour < 19 ? ["Selamat sore! Saya robot IFA. Senjanya bagus dari jendela ini.", "Good evening! I am the IFA robot. Dusk looks good from this window."]
  : ["Selamat malam! Saya robot IFA. Kota di luar sedang cantik-cantiknya.", "Good evening! I am the IFA robot. The city outside is at its best."];

/**
 * The desk robot is the photographed cut-out in three layers (body, head, arm)
 * plus drawn eyes. It rests between movements: a glance, a blink or a small
 * shift of weight every few seconds, never a loop. Its feet are the pivot of
 * every body movement, so it stays planted on the desk.
 */
export default function StudioRobot({ mode, running, locale }: { mode: string; running: boolean; locale: Locale }) {
  const robotRef = useRef<HTMLButtonElement>(null);
  const greet = useRef<(() => void) | null>(null);
  const [speech, setSpeech] = useState<string | null>(null);
  const speaking = speech !== null, setSpeaking = (on: boolean) => { if (!on) setSpeech(null); };
  const queue = useRef<number[] | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voiceTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
    if (utteranceRef.current) {
      utteranceRef.current.onend = null; utteranceRef.current.onerror = null;
      window.speechSynthesis?.cancel();
    }
  }, []);
  useEffect(() => {
    const robot = robotRef.current, scene = robot?.closest<HTMLElement>("[data-studio-theme]");
    if (!robot || !scene || !running || mode === "off") return;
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
          // Now and then it settles its weight, pivoting on its feet.
          if (Math.random() < .35) gsap.to(robot, { rotation: side * .9, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: 1 });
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
    if (mode === "auto") { window.addEventListener("pointermove", follow, { passive: true }); window.addEventListener("blur", rest); }
    return () => {
      window.clearTimeout(release); window.removeEventListener("pointermove", follow); window.removeEventListener("blur", rest);
      greet.current = null; gsap.killTweensOf([head, arm, robot, ...lids, ...pupils]); rig.revert();
      gsap.set([head, arm, robot, ...lids, ...pupils], { clearProps: "transform" });
      delete robot.dataset.tracking;
    };
  }, [running, mode]);
  const hello = () => {
    // First the greeting for this hour; after that every line once, in a fresh shuffle each round.
    let line: [string, string];
    if (!queue.current) { queue.current = []; line = hourly(new Date().getHours()); }
    else {
      if (!queue.current.length) queue.current = gsap.utils.shuffle(LINES.map((_, index) => index));
      line = LINES[queue.current.pop()!];
    }
    const text = line[locale === "en" ? 1 : 0];
    greet.current?.(); setSpeech(text);
    if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
    voiceTimer.current = window.setTimeout(() => setSpeaking(false), 2600 + text.length * 70);
    // Sound only ever starts here, from the visitor's own click.
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    if (utteranceRef.current) { utteranceRef.current.onend = null; utteranceRef.current.onerror = null; }
    window.speechSynthesis.cancel();
    const message = new SpeechSynthesisUtterance(text);
    message.lang = locale === "en" ? "en-US" : "id-ID"; message.rate = 1.03; message.pitch = 1.15; message.volume = .7;
    const voice = window.speechSynthesis.getVoices().find(item => item.lang.startsWith(locale === "en" ? "en" : "id")); if (voice) message.voice = voice;
    message.onend = message.onerror = () => { setSpeaking(false); utteranceRef.current = null; };
    utteranceRef.current = message; window.speechSynthesis.speak(message);
  };
  return <button ref={robotRef} type="button" className={styles.robot} onClick={hello} data-studio-robot data-speaking={speaking} aria-label={locale === "en" ? "Robot: wave and say hello" : "Robot: melambaikan tangan dan menyapa"}>
    <span className={styles.robotBody} />
    <span className={styles.robotHead} data-robot-head>
      <i className={styles.robotSocket} data-eye="left"><i className={styles.robotEye} data-robot-eye><i className={styles.robotPupil} data-robot-pupil /></i></i>
      <i className={styles.robotSocket} data-eye="right"><i className={styles.robotEye} data-robot-eye><i className={styles.robotPupil} data-robot-pupil /></i></i>
    </span>
    <span className={styles.robotArm} data-robot-arm />
    {speech && <span className={styles.robotSpeech} role="status">{speech}</span>}
  </button>;
}
