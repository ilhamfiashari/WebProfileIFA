/**
 * The laptop's "mini computer": a small in-memory machine behind the demo
 * terminal and its file explorer.
 *
 * It is a simulation with hard edges. Commands are matched against a fixed
 * table; arguments are plain text handled by the functions below. Nothing is
 * evaluated, no process is started and no request leaves the page: `ping`,
 * `traceroute`, `mqtt` and `scan` print prepared sample output. Files live in
 * this module's memory only and disappear when the viewer closes.
 */
export type Line = { kind: "in" | "out" | "ok" | "warn"; text: string };
type File = { kind: "file"; text: string; own?: boolean };
type Dir = { kind: "dir"; children: Map<string, Entry>; own?: boolean };
type Entry = File | Dir;
export type Machine = { root: Dir; cwd: string[]; history: string[]; hidden: string; made: number };
export type Outcome = { lines: Line[]; later?: { after: number; lines: Line[] }[]; pending?: Promise<Line[]>; effect?: "clear" | "exit" | { mode: string } };

const dir = (entries: Record<string, Entry>): Dir => ({ kind: "dir", children: new Map(Object.entries(entries)) });
const file = (text: string): File => ({ kind: "file", text });
const HOSTS: Record<string, [address: string, base: number]> = { gateway: ["192.0.2.1", 1.2], "sensor-1": ["192.0.2.21", 3.4], "sensor-2": ["192.0.2.22", 3.9], server: ["198.51.100.10", 12.6], "ifa.demo": ["203.0.113.7", 24.1] };
export const SCREENS = ["auto", "kali", "terminal", "stego", "network", "dashboard", "iot", "research"];

export function createMachine(english: boolean): Machine {
  const t = (id: string, en: string) => english ? en : id;
  return {
    cwd: [], history: [], hidden: "", made: 0,
    root: dir({
      "readme.md": file(t("# Mini komputer IFA\nSimulasi aman di situs profil Ilham Firman Ashari.\nJelajahi folder dengan ls, cd dan cat, atau klik di panel Berkas.\nKetik help untuk daftar perintah.", "# IFA mini computer\nA safe simulation on Ilham Firman Ashari's profile site.\nExplore the folders with ls, cd and cat, or click in the Files panel.\nType help for the list of commands.")),
      "contact.txt": file(t("Gunakan halaman Kontak di situs ini untuk menghubungi.", "Use the Contact page of this site to get in touch.")),
      stego: dir({
        "howto.md": file(t("# Steganografi LSB\nSetiap kanal warna piksel disimpan sebagai 8 bit.\nBit terakhir (LSB) hampir tidak mengubah warna, jadi bisa dipinjam untuk menyimpan pesan.\nCoba: stego hide halo   lalu   stego reveal", "# LSB steganography\nEach colour channel of a pixel is stored as 8 bits.\nThe last bit (LSB) barely changes the colour, so it can carry a message.\nTry: stego hide hello   then   stego reveal")),
        "cover.txt": file("pixel  R    G    B\n0      182  141  96\n1      180  139  97\n2      177  138  94\n3      176  135  92"),
      }),
      crypto: dir({
        "caesar.md": file(t("# Sandi Caesar\nGeser setiap huruf sejauh n. Mudah dipecahkan, bagus untuk belajar.\nCoba: caesar 3 halo dunia", "# Caesar cipher\nShift every letter by n. Easy to break, good for learning.\nTry: caesar 3 hello world")),
        "hash.md": file(t("# Hash\nHash mengubah teks apa pun menjadi sidik jari berukuran tetap.\nSatu huruf berbeda menghasilkan hash yang sama sekali lain.\nCoba: hash halo   dan   hash Halo", "# Hash\nA hash turns any text into a fixed-size fingerprint.\nOne different letter gives a completely different hash.\nTry: hash hello   and   hash Hello")),
        "base64.md": file(t("# Base64\nBase64 adalah penyandian, bukan enkripsi: siapa pun bisa membaliknya.\nCoba: base64 halo   lalu   base64 -d aGFsbw==", "# Base64\nBase64 is an encoding, not encryption: anyone can reverse it.\nTry: base64 hello   then   base64 -d aGVsbG8=")),
      }),
      network: dir({
        "topology.txt": file("laptop ── gateway ── firewall ── server\n            │\n            ├── sensor-1\n            └── sensor-2"),
        "ports.md": file(t("# Port umum\n22   SSH    akses jarak jauh terenkripsi\n53   DNS    nama ke alamat\n80   HTTP   web tanpa enkripsi\n443  HTTPS  web dengan TLS\n1883 MQTT   pesan IoT\nCoba: ping gateway   atau   traceroute server", "# Common ports\n22   SSH    encrypted remote access\n53   DNS    names to addresses\n80   HTTP   web without encryption\n443  HTTPS  web with TLS\n1883 MQTT   IoT messaging\nTry: ping gateway   or   traceroute server")),
      }),
      iot: dir({
        "sensors.json": file('{\n  "sensor-1": { "type": "temperature", "unit": "C" },\n  "sensor-2": { "type": "humidity", "unit": "%" }\n}'),
        "mqtt.md": file(t("# MQTT\nPerangkat menerbitkan pesan ke topik; pelanggan menerima yang cocok.\nlab/# berarti semua topik di bawah lab.\nCoba: mqtt sub lab/#   atau   iot status", "# MQTT\nDevices publish messages to topics; subscribers receive the ones that match.\nlab/# means every topic under lab.\nTry: mqtt sub lab/#   or   iot status")),
      }),
      research: dir({ "topics.md": file(t("# Topik\n- Keamanan siber\n- Internet of Things\n- Kecerdasan buatan\nRincian ada di halaman profil situs ini.", "# Topics\n- Cybersecurity\n- Internet of Things\n- Artificial intelligence\nDetails are on this site's profile pages.")) }),
    }),
  };
}

const out = (text: string): Line => ({ kind: "out", text });
const warn = (text: string): Line => ({ kind: "warn", text });
const ok = (text: string): Line => ({ kind: "ok", text });
export const promptPath = (machine: Machine) => `~${machine.cwd.map(part => `/${part}`).join("")}`;
const at = (machine: Machine, path: string[]): Entry | null => {
  let node: Entry = machine.root;
  for (const part of path) { if (node.kind !== "dir") return null; const next = node.children.get(part); if (!next) return null; node = next; }
  return node;
};
/** Resolve a typed path against the working folder. The home folder is the top; `..` cannot leave it. */
function resolve(machine: Machine, raw: string | undefined) {
  const path = raw && (raw.startsWith("~") || raw.startsWith("/")) ? [] : [...machine.cwd];
  for (const part of (raw ?? "").replace(/^~/, "").split("/")) { if (!part || part === ".") continue; if (part === "..") path.pop(); else path.push(part); }
  return path;
}
/** Folders first, then files, for the listing and the explorer. */
export function listing(machine: Machine, path = machine.cwd) {
  const node = at(machine, path);
  if (!node || node.kind !== "dir") return [];
  return [...node.children].map(([name, entry]) => ({ name, folder: entry.kind === "dir" })).sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
}
const tree = (node: Dir, indent = ""): string[] => [...node.children].flatMap(([name, entry], index, all) => {
  const last = index === all.length - 1;
  return [`${indent}${last ? "└── " : "├── "}${name}${entry.kind === "dir" ? "/" : ""}`, ...(entry.kind === "dir" ? tree(entry, indent + (last ? "    " : "│   ")) : [])];
});
const NAME = /^[a-z0-9][a-z0-9._-]{0,23}$/;
const bits = (text: string) => [...new TextEncoder().encode(text)].map(byte => byte.toString(2).padStart(8, "0")).join("");

/** Run one line of input. Unknown commands and bad arguments get a plain refusal. */
export function run(machine: Machine, input: string, english: boolean): Outcome {
  const t = (id: string, en: string) => english ? en : id;
  const typed = input.slice(0, 96).trim().replace(/\s+/g, " ");
  if (!typed) return { lines: [] };
  machine.history.push(typed); if (machine.history.length > 40) machine.history.shift();
  const [name, ...rest] = typed.split(" "), command = name.toLowerCase(), text = rest.join(" ");
  const missing = (what: string) => ({ lines: [warn(t(`Tidak ada berkas atau folder: ${what}`, `No such file or folder: ${what}`))] });
  switch (command) {
    case "help": return { lines: [
      t("Berkas    ls · cd <folder> · pwd · cat <berkas> · tree · mkdir <nama> · touch <nama> · rm <nama>", "Files     ls · cd <folder> · pwd · cat <file> · tree · mkdir <name> · touch <name> · rm <name>"),
      t("Sandi     caesar <geser> <teks> · base64 [-d] <teks> · hash <teks>", "Ciphers   caesar <shift> <text> · base64 [-d] <text> · hash <text>"),
      t("Stego     stego hide <teks> · stego reveal", "Stego     stego hide <text> · stego reveal"),
      t("Jaringan  ping <host> · traceroute server · hosts · scan --demo", "Network   ping <host> · traceroute server · hosts · scan --demo"),
      t("IoT       iot status · mqtt sub lab/#", "IoT       iot status · mqtt sub lab/#"),
      t("Sistem    whoami · date · neofetch · status · history · echo <teks> · mode <layar> · clear · exit", "System    whoami · date · neofetch · status · history · echo <text> · mode <screen> · clear · exit"),
    ].map(out) };
    case "clear": return { lines: [], effect: "clear" };
    case "exit": return { lines: [], effect: "exit" };
    case "whoami": return { lines: [out(t("guest (pengunjung demo, tanpa akun)", "guest (demo visitor, no account)"))] };
    case "date": return { lines: [out(new Date().toLocaleString(english ? "en-GB" : "id-ID"))] };
    case "pwd": return { lines: [out(`/home/guest${machine.cwd.map(part => `/${part}`).join("")}`)] };
    case "echo": return { lines: [out(text)] };
    case "history": return { lines: machine.history.map((entry, index) => out(`${String(index + 1).padStart(3)}  ${entry}`)) };
    case "status": return { lines: [t("mesin      mini komputer IFA (simulasi)", "machine    IFA mini computer (simulation)"), t("jaringan   tidak dipakai; keluaran jaringan adalah sampel", "network    not used; network output is sample data"), t("berkas     hanya di memori halaman ini", "files      in this page's memory only"), t("perangkat  tanpa akses ke perangkat Anda", "device     no access to your device")].map(out) };
    case "neofetch": return { lines: ["   ___ ___ _      guest@ifa-demo", "  |_ _| __/_\\     ---------------", "   | || _/ _ \\    OS      IFA demo OS (simulation)", "  |___|_/_/ \\_\\   Shell   demo shell", "                  Lab     stego · crypto · network · iot"].map(out) };
    case "hosts": return { lines: Object.entries(HOSTS).map(([host, [address]]) => out(`${address.padEnd(15)} ${host}`)) };
    case "ls": {
      const path = resolve(machine, rest[0]), node = at(machine, path);
      if (!node) return missing(rest[0]);
      if (node.kind === "file") return { lines: [out(path[path.length - 1])] };
      const names = listing(machine, path).map(entry => entry.folder ? `${entry.name}/` : entry.name);
      return { lines: [out(names.length ? names.join("   ") : t("(kosong)", "(empty)"))] };
    }
    case "cd": {
      // A bare `cd` goes home, as in a shell.
      const path = rest[0] ? resolve(machine, rest[0]) : [], node = at(machine, path);
      if (!node) return missing(rest[0]);
      if (node.kind !== "dir") return { lines: [warn(t(`Bukan folder: ${rest[0]}`, `Not a folder: ${rest[0]}`))] };
      machine.cwd = path; return { lines: [] };
    }
    case "cat": case "open": {
      if (!rest[0]) return { lines: [warn(t("Tulis nama berkasnya, misalnya: cat readme.md", "Name a file, for example: cat readme.md"))] };
      const node = at(machine, resolve(machine, rest[0]));
      if (!node) return missing(rest[0]);
      if (node.kind === "dir") return { lines: [warn(t(`${rest[0]} adalah folder. Gunakan cd atau ls.`, `${rest[0]} is a folder. Use cd or ls.`))] };
      return { lines: (node.text || t("(berkas kosong)", "(empty file)")).split("\n").map(out) };
    }
    case "tree": return { lines: [out(promptPath(machine)), ...tree(at(machine, machine.cwd) as Dir).map(out)] };
    case "mkdir": case "touch": {
      const folder = at(machine, machine.cwd) as Dir;
      if (!NAME.test(rest[0] ?? "")) return { lines: [warn(t("Nama: huruf kecil, angka, titik, minus atau garis bawah, paling banyak 24 karakter.", "Names: lower-case letters, digits, dot, dash or underscore, 24 characters at most."))] };
      if (folder.children.has(rest[0])) return { lines: [warn(t(`${rest[0]} sudah ada.`, `${rest[0]} already exists.`))] };
      if (machine.made >= 12) return { lines: [warn(t("Demo ini membatasi 12 berkas atau folder buatan Anda.", "This demo keeps at most 12 files or folders of your own."))] };
      machine.made++; folder.children.set(rest[0], command === "mkdir" ? { kind: "dir", children: new Map(), own: true } : { kind: "file", text: "", own: true });
      return { lines: [ok(t(`${rest[0]} dibuat (hanya di memori halaman ini).`, `${rest[0]} created (in this page's memory only).`))] };
    }
    case "rm": {
      const folder = at(machine, machine.cwd) as Dir, target = folder.children.get(rest[0] ?? "");
      if (!target) return missing(rest[0] ?? "");
      if (!target.own) return { lines: [warn(t("Berkas bawaan demo tidak bisa dihapus. Hanya buatan Anda sendiri.", "The demo's own files cannot be removed. Only the ones you made."))] };
      if (target.kind === "dir" && target.children.size) return { lines: [warn(t("Folder itu belum kosong.", "That folder is not empty."))] };
      folder.children.delete(rest[0]); machine.made--; return { lines: [ok(t(`${rest[0]} dihapus.`, `${rest[0]} removed.`))] };
    }
    case "caesar": {
      const shift = Number(rest[0]), plain = rest.slice(1).join(" ");
      if (!Number.isInteger(shift) || Math.abs(shift) > 25 || !plain) return { lines: [warn(t("Contoh: caesar 3 halo dunia", "Example: caesar 3 hello world"))] };
      const turned = plain.replace(/[a-z]/gi, letter => { const base = letter <= "Z" ? 65 : 97; return String.fromCharCode((letter.charCodeAt(0) - base + shift + 26) % 26 + base); });
      return { lines: [out(turned), out(t(`Geser ${-shift} untuk membalik.`, `Shift by ${-shift} to reverse it.`))] };
    }
    case "base64": {
      const decode = rest[0] === "-d", value = decode ? rest.slice(1).join(" ") : text;
      if (!value) return { lines: [warn(t("Contoh: base64 halo   atau   base64 -d aGFsbw==", "Example: base64 hello   or   base64 -d aGVsbG8="))] };
      try {
        if (!decode) return { lines: [out(btoa(String.fromCharCode(...new TextEncoder().encode(value))))] };
        return { lines: [out(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(value), character => character.charCodeAt(0))))] };
      } catch { return { lines: [warn(t("Itu bukan Base64 yang sah.", "That is not valid Base64."))] }; }
    }
    case "hash": {
      if (!text) return { lines: [warn(t("Contoh: hash halo", "Example: hash hello"))] };
      if (!globalThis.crypto?.subtle) return { lines: [warn(t("Peramban ini tidak menyediakan SHA-256.", "This browser does not provide SHA-256."))] };
      // The digest is computed locally by the browser's own Web Crypto.
      return { lines: [], pending: crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(digest => [out(`SHA-256  ${[...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("")}`)], () => [warn(t("Hash gagal dihitung.", "The hash could not be computed."))]) };
    }
    case "stego": {
      if (rest[0] === "hide") {
        const secret = rest.slice(1).join(" ").slice(0, 24);
        if (!secret) return { lines: [warn(t("Contoh: stego hide halo", "Example: stego hide hello"))] };
        machine.hidden = secret;
        const stream = bits(secret), sample = [182, 141, 96, 180, 139, 97, 177, 138];
        return { lines: [
          out(t(`pesan  "${secret}" = ${stream.length} bit`, `message "${secret}" = ${stream.length} bits`)), out(`bit    ${stream.slice(0, 32)}${stream.length > 32 ? "…" : ""}`),
          out(t("kanal  sebelum    sesudah    bit", "chan   before     after      bit")),
          ...sample.map((value, index) => { const bit = stream[index] ?? "0", after = (value & 254) | Number(bit); return out(`${"RGB"[index % 3]}${Math.floor(index / 3)}     ${value.toString(2).padStart(8, "0")}   ${after.toString(2).padStart(8, "0")}   ${bit}${after === value ? "" : "  ±1"}`); }),
          ok(t(`Tersimpan di ${stream.length} kanal warna. Tiap kanal berubah paling banyak 1 dari 255.`, `Stored in ${stream.length} colour channels. Each channel changes by at most 1 in 255.`)),
        ] };
      }
      if (rest[0] === "reveal") return { lines: machine.hidden ? [out(t("Membaca bit terakhir setiap kanal…", "Reading the last bit of every channel…")), ok(`"${machine.hidden}"`)] : [warn(t("Belum ada pesan. Coba: stego hide halo", "Nothing is hidden yet. Try: stego hide hello"))] };
      return { lines: [warn(t("Gunakan: stego hide <teks>   atau   stego reveal", "Use: stego hide <text>   or   stego reveal"))] };
    }
    case "ping": {
      // Own keys only, so a name such as "constructor" is not mistaken for a host.
      if (!Object.hasOwn(HOSTS, (rest[0] ?? "").toLowerCase())) return { lines: [warn(t("Host itu tidak ada di jaringan demo. Lihat daftarnya dengan: hosts", "That host is not on the demo network. List them with: hosts"))] };
      const [address, base] = HOSTS[rest[0].toLowerCase()], times = [0, 1, 2, 3].map(index => (base * (.92 + ((index * 37) % 17) / 100)).toFixed(1));
      return { lines: [out(t(`PING ${rest[0]} (${address}) · balasan sampel, tidak ada paket yang dikirim`, `PING ${rest[0]} (${address}) · sample replies, no packet is sent`))], later: [...times.map((ms, index) => ({ after: 420 * (index + 1), lines: [out(`64 bytes from ${address}: icmp_seq=${index + 1} ttl=64 time=${ms} ms`)] })), { after: 2100, lines: [ok(t("4 dikirim, 4 diterima, 0% hilang (simulasi)", "4 sent, 4 received, 0% loss (simulated)"))] }] };
    }
    case "traceroute": {
      if ((rest[0] ?? "").toLowerCase() !== "server") return { lines: [warn(t("Demo ini hanya punya satu rute: traceroute server", "This demo has one route: traceroute server"))] };
      const hops = [["gateway", "192.0.2.1", "1.2"], ["firewall", "192.0.2.254", "2.0"], ["isp-demo", "203.0.113.1", "8.7"], ["server", "198.51.100.10", "12.6"]];
      return { lines: [out(t("traceroute ke server · lompatan sampel", "traceroute to server · sample hops"))], later: hops.map(([hop, address, ms], index) => ({ after: 500 * (index + 1), lines: [out(`${index + 1}  ${hop.padEnd(9)} ${address.padEnd(15)} ${ms} ms`)] })) };
    }
    case "scan": {
      if (text !== "--demo") return { lines: [warn(t("Hanya tersedia: scan --demo", "Only available: scan --demo"))] };
      const steps = ["sample TLS configuration", "sample security headers", "sample cookie flags", "sample login policy"];
      return { lines: [], later: [...steps.map((step, index) => ({ after: 450 * (index + 1), lines: [out(`[${"#".repeat((index + 1) * 5).padEnd(20, ".")}] ${(index + 1) * 25}%  [demo] ${step}`)] })), { after: 2250, lines: [ok(t("Scan demo selesai: 4 pemeriksaan sampel, tidak ada yang dihubungi.", "Demo scan complete: 4 sample checks, nothing contacted."))] }] };
    }
    case "iot": {
      if (rest[0] !== "status") return { lines: [warn(t("Gunakan: iot status", "Use: iot status"))] };
      return { lines: [t("perangkat  jenis        nilai     status", "device     type         value     state"), "sensor-1   temperature  27.4 C    online", "sensor-2   humidity     63 %      online", t("gateway    hub          2 klien   online", "gateway    hub          2 clients online"), t("(nilai sampel)", "(sample values)")].map(out) };
    }
    case "mqtt": {
      if (typed.toLowerCase() !== "mqtt sub lab/#") return { lines: [warn(t("Gunakan: mqtt sub lab/#", "Use: mqtt sub lab/#"))] };
      const feed = ["lab/sensor-1/temperature 27.4", "lab/sensor-2/humidity 63", "lab/sensor-1/temperature 27.5", "lab/gateway/clients 2", "lab/sensor-2/humidity 62"];
      return { lines: [out(t("Berlangganan lab/# · pesan sampel", "Subscribed to lab/# · sample messages"))], later: [...feed.map((message, index) => ({ after: 520 * (index + 1), lines: [out(message)] })), { after: 3200, lines: [ok(t("Langganan demo ditutup.", "Demo subscription closed."))] }] };
    }
    case "mode": {
      const screen = (rest[0] ?? "").toLowerCase();
      if (!SCREENS.includes(screen)) return { lines: [warn(`${t("Layar yang tersedia", "Available screens")}: ${SCREENS.join(", ")}`)] };
      return { lines: [ok(t(`Layar laptop diatur ke ${screen}.`, `Laptop display set to ${screen}.`))], effect: { mode: screen } };
    }
    default: return { lines: [warn(t("Perintah itu tidak tersedia di demo ini. Ketik help.", "That command is not part of this demo. Type help."))] };
  }
}
