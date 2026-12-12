#!/usr/bin/env node
// Verifies the student-facing interface is fully translated:
//  1. every t("…") sentence has an English dictionary entry,
//  2. no Indonesian text is left un-wrapped in student screens,
//  3. every Indonesian error message the backend / BFF can show has an entry.
// Run: node scripts/check-i18n.mjs        (exit 1 on any problem)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backendRoot = resolve(root, "../WebProfileIFA-Backend");

// ---------- dictionary (TS -> evaluated with a tiny CJS loader)
function loadDictionary() {
  const dir = join(root, "src/i18n/dictionary");
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const source = readFileSync(file, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    });
    const mod = { exports: {} };
    cache.set(file, mod);
    const localRequire = (spec) => load(join(dirname(file), `${spec.replace(/^\.\//, "")}.ts`));
    new Function("exports", "require", "module", outputText)(mod.exports, localRequire, mod);
    return mod.exports;
  };
  const exports = load(join(dir, "index.ts"));
  return { EN: exports.EN, ID: exports.ID };
}
const { EN, ID } = loadDictionary();

const normalise = (text) => text.replace(/\$\{[^}]*\}|\{\w+\}/g, "{}");
const normalisedKeys = new Set(Object.keys(EN).map(normalise));
const isCovered = (text) => text in EN || normalisedKeys.has(normalise(text));

// ---------- helpers
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (name === "node_modules" || name === ".next") continue;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.(spec|test)\./.test(name)) out.push(full);
  }
  return out;
}

const INDONESIAN =
  /\b(yang|dan|untuk|kamu|belum|sudah|tidak|dengan|dari|pada|akan|atau|jadwal|bimbingan|dosen|mahasiswa|riwayat|dokumen|catatan|silakan|segera|lihat|tanggal|kembali|hapus|simpan|batal|gagal|berhasil|judul|ajukan|daftar|tutup|masuk|keluar|pilih|isi|kirim|unggah|terima|kasih|sebelum|setelah|lagi|saja|bisa|harus|maksimal|hubungi|halaman|bahasa|pengaturan|notifikasi|perangkat|sesi|aktif|menunggu|disetujui|tugas akhir|permintaan|jika|karena|sedang|tersedia|terlambat|selesai|mengirim|menyimpan|memuat|membatalkan)\b/i;

const ALLOW = existsSync(join(root, "scripts/i18n-allow.json"))
  ? new Set(JSON.parse(readFileSync(join(root, "scripts/i18n-allow.json"), "utf8")))
  : new Set();

const problems = { missing: [], raw: [], messages: [] };
const usedKeys = new Set();

function isTCall(node) {
  return (
    ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t"
  );
}
const insideTCall = (node) => {
  for (let p = node.parent; p; p = p.parent) if (isTCall(p)) return true;
  return false;
};
// literals used as data / identifiers, never as visible prose
function isNonVisible(node) {
  const p = node.parent;
  if (!p) return false;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  if (ts.isJsxAttribute(p)) {
    return !/^(title|placeholder|alt|aria-label|label|description|helperText|hint|message|name)$/.test(
      p.name.text,
    );
  }
  if (ts.isPropertyAssignment(p) && p.initializer === node) {
    const key = p.name.getText();
    return /^(className|href|src|type|id|kind|method|headers|Content-Type|accent|dot|badge|icon|key|value|href|timeZone|weekday|month|year|day|hour|minute|dateStyle|timeStyle|sameSite|path|cache|credentials|mode|rel|target|role|variant|size|status|category|state)$/.test(
      key,
    );
  }
  if (ts.isElementAccessExpression(p) || ts.isPropertyAccessExpression(p)) return true;
  if (
    ts.isCaseClause(p) ||
    (ts.isBinaryExpression(p) && ["===", "!==", "==", "!="].includes(p.operatorToken.getText()))
  )
    return true;
  if (
    ts.isCallExpression(p) &&
    /^(fetch|useState|require|cn|clsx|classNames|encodeURIComponent|JSON\.parse|Number|String|new Date|Set)$/.test(
      p.expression.getText(),
    )
  )
    return true;
  return false;
}

// Calls whose string arguments end up on screen.
const VISIBLE_CALLS =
  /(?:^|\.)(set\w*(Error|Notice|Message|Success|Status|Feedback)\w*|alert|confirm|prompt|Error|AccountApiError)$/;
const VISIBLE_PROPS =
  /^(label|title|description|message|placeholder|hint|text|heading|caption|name|emptyText|helper)$/;
const NEVER_VISIBLE_PROPS =
  /^(className|href|src|type|id|kind|method|headers|Content-Type|accent|dot|badge|icon|key|timeZone|weekday|month|year|day|hour|minute|dateStyle|timeStyle|sameSite|path|cache|credentials|mode|rel|target|role|variant|size|status|category|state|pill|tone|value|name|autoComplete|inputMode|htmlFor|for|action|width|height|style|color|bg|border)$/;

function isVisibleLiteral(node) {
  let child = node;
  for (let p = node.parent; p; child = p, p = p.parent) {
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
      const callee = p.expression.getText();
      if (VISIBLE_CALLS.test(callee)) return true;
      if (callee === "t" || callee === "msg") return false;
      // t(x || "…") handled elsewhere; other calls (fetch, Number, ...) aren't UI
      if (!ts.isCallExpression(p) || p.arguments.includes(child)) return false;
    }
    if (ts.isJsxExpression(p)) {
      // {cond ? "a" : "b"} in text position is visible; as an attribute value
      // only the prose attributes are.
      if (p.parent && ts.isJsxAttribute(p.parent)) {
        return /^(title|placeholder|alt|aria-label|label|description|hint|helperText|message|caption|submitLabel|subtitle|heading|emptyText|text|tooltip|sub|note)$/.test(
          p.parent.name.text,
        );
      }
      return true;
    }
    if (ts.isJsxAttribute(p))
      return /^(title|placeholder|alt|aria-label|label|description|hint|helperText|message|caption|submitLabel|subtitle|heading|emptyText|text|tooltip|sub|note)$/.test(
        p.name.text,
      );
    if (ts.isPropertyAssignment(p) && p.initializer === child) {
      const key = p.name.getText();
      if (NEVER_VISIBLE_PROPS.test(key) && !VISIBLE_PROPS.test(key)) return false;
      if (VISIBLE_PROPS.test(key)) return true;
      // unknown key: fall through to Indonesian-marker heuristic
      return null;
    }
    if (ts.isBinaryExpression(p) && ["===", "!==", "==", "!="].includes(p.operatorToken.getText()))
      return false;
    if (
      ts.isCaseClause(p) ||
      ts.isImportDeclaration(p) ||
      ts.isExportDeclaration(p) ||
      ts.isElementAccessExpression(p)
    )
      return false;
    if (
      ts.isArrayLiteralExpression(p) ||
      ts.isConditionalExpression(p) ||
      ts.isParenthesizedExpression(p) ||
      ts.isBinaryExpression(p) ||
      ts.isAsExpression(p) ||
      ts.isReturnStatement(p) ||
      ts.isVariableDeclaration(p)
    )
      continue;
    if (ts.isBlock(p) || ts.isSourceFile(p)) break;
  }
  return null; // undecided
}

function scanUi(file, dict = EN, publicMode = false) {
  const source = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const rel = relative(root, file);
  const checkKey = (text) => {
    usedKeys.add(text);
    if (!(text in dict) && !ALLOW.has(text)) problems.missing.push(`${rel}: "${text}"`);
  };
  const visit = (node) => {
    if (
      isTCall(node) ||
      (ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "msg")
    ) {
      const arg = node.arguments[0];
      const literals = [];
      const collect = (n) => {
        if (!n) return;
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) literals.push(n.text);
        else if (ts.isBinaryExpression(n)) {
          collect(n.left);
          collect(n.right);
        } else if (ts.isConditionalExpression(n)) {
          collect(n.whenTrue);
          collect(n.whenFalse);
        } else if (ts.isParenthesizedExpression(n)) collect(n.expression);
      };
      collect(arg);
      for (const text of literals) checkKey(text);
    }
    if (ts.isJsxText(node)) {
      const text = node.getText().replace(/\s+/g, " ").trim();
      if (text && /[A-Za-zÀ-ÿ]/.test(text) && !/^[\W\d_]+$/.test(text) && !ALLOW.has(text)) {
        problems.raw.push(
          `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}: JSX text "${text}"`,
        );
      }
    }
    // Keys, literal types and enum members are identifiers, not prose.
    const dataPosition =
      node.parent &&
      (ts.isLiteralTypeNode(node.parent) ||
        ts.isEnumMember(node.parent) ||
        ts.isPropertySignature(node.parent) ||
        ts.isComputedPropertyName(node.parent) ||
        ((ts.isPropertyAssignment(node.parent) || ts.isPropertyDeclaration(node.parent)) &&
          node.parent.name === node));
    if (
      (ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateExpression(node)) &&
      !dataPosition &&
      !insideTCall(node)
    ) {
      const rawText = ts.isTemplateExpression(node) ? node.getText().slice(1, -1) : node.text;
      // Only the prose around `${…}` slots counts; class names / URLs built
      // from templates aren't sentences.
      const text = rawText
        .replace(/\$\{[^}]*\}/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (text.length > 1 && /[A-Za-zÀ-ÿ]/.test(text) && !ALLOW.has(text)) {
        const visible = isVisibleLiteral(node);
        const codeish = /^[a-z0-9_\-/:.[\]#@$%&?=, ]+$/.test(text) || /^[A-Z_]+$/.test(text);
        // The public site is written in English, so an undecided literal is
        // suspicious when it reads like a sentence rather than an identifier.
        const sentence = /^[A-Z][A-Za-z'’,.\- ]* [A-Za-z'’,.\- ]+/.test(text) && !codeish;
        const undecided = publicMode
          ? sentence || (INDONESIAN.test(text) && !codeish)
          : INDONESIAN.test(text) && !codeish;
        const flagged =
          visible === true
            ? !codeish || INDONESIAN.test(text)
            : visible === null
              ? undecided
              : false;
        if (flagged) {
          problems.raw.push(
            `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}: literal "${text}"`,
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// ---------- server-produced messages (must be translatable)
function scanMessages(file, pattern, label) {
  const source = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const rel = relative(resolve(root, ".."), file);
  const collect = (node, out) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) out.push(node.text);
    else if (ts.isTemplateExpression(node)) out.push(node.getText().slice(1, -1));
    ts.forEachChild(node, (c) => collect(c, out));
  };
  const visit = (node) => {
    if (pattern(node)) {
      const found = [];
      collect(node, found);
      for (const text of found) {
        if (text.length > 6 && INDONESIAN.test(text) && !ALLOW.has(text) && !isCovered(text)) {
          problems.messages.push(`${label} ${rel}: "${text}"`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const isExceptionCall = (node) =>
  (ts.isNewExpression(node) || ts.isCallExpression(node)) &&
  /Exception$/.test(node.expression.getText());
const isMessageProp = (node) => ts.isPropertyAssignment(node) && node.name.getText() === "message";

// ---------- run
const uiDirs = [
  "src/app/(public)/dashboard-mahasiswa",
  "src/app/(public)/announcement-web",
  "src/app/(public)/perwalian-mhs-ifa",
  "src/app/(public)/undangan-bimbingan",
  "src/app/(admin)/admin-ifa/activity-logs",
  "src/app/(admin)/admin-ifa/site-users",
  "src/app/(admin)/admin-ifa/media",
  "src/app/(admin)/admin-ifa/announcements",
  "src/app/(admin)/admin-ifa/chatbot-perwalian",
  "src/app/(admin)/admin-ifa/chatbot-penjaminan-mutu",
  "src/app/(public)/verifikasi-login",
  "src/app/(public)/_components/common/locale-switcher.tsx",
  "src/app/(public)/_components/common/mfa-challenge.tsx",
  "src/app/(public)/_components/calendar",
];
for (const entry of uiDirs) {
  const full = join(root, entry);
  if (!existsSync(full)) continue;
  for (const file of statSync(full).isDirectory() ? walk(full) : [full]) scanUi(file);
}

// Public site: mostly English source text (Indonesian dictionary), with some
// Indonesian-language pages (course materials), so either dictionary counts.
const publicDirs = [
  "src/app/(public)/(root)",
  "src/app/(public)/layout.tsx",
  "src/app/(public)/not-found.tsx",
  "src/app/not-found.tsx",
  "src/app/(public)/_components",
  "src/app/(public)/_config",
  "src/lib/software-security-html.ts",
];
const dashboardPrefixes = [
  "src/app/(public)/_components/calendar",
  "src/app/(public)/_components/common/mfa-challenge.tsx",
  "src/app/(public)/_components/common/locale-switcher.tsx",
];
for (const entry of publicDirs) {
  const full = join(root, entry);
  if (!existsSync(full)) continue;
  for (const file of statSync(full).isDirectory() ? walk(full) : [full]) {
    const rel = relative(root, file);
    if (dashboardPrefixes.some((prefix) => rel.startsWith(prefix))) continue;
    scanUi(file, { ...EN, ...ID }, true);
  }
}

// Admin panel: written in a mix of Indonesian and English, both directions
// are needed, so either dictionary counts (like the public site).
const adminDirs = [
  "src/app/(admin)",
  "src/layout",
  "src/components/header",
  "src/components/ui",
  "src/components/form",
  "src/components/common",
  "src/lib/content-i18n.ts",
];
const adminKeys = new Set();
for (const entry of adminDirs) {
  const full = join(root, entry);
  if (!existsSync(full)) continue;
  for (const file of statSync(full).isDirectory() ? walk(full) : [full]) {
    const before = new Set(usedKeys);
    scanUi(file, { ...EN, ...ID }, true);
    for (const key of usedKeys) if (!before.has(key)) adminKeys.add(key);
  }
}
// Direction: an Indonesian sentence needs an English entry, an English one an
// Indonesian entry, otherwise one language silently shows the other.
for (const key of adminKeys) {
  if (ALLOW.has(key) || !/[A-Za-zÀ-ÿ]{2,}/.test(key.replace(/\{\w+\}/g, ""))) continue;
  const looksIndonesian = INDONESIAN.test(key) || (key in EN && EN[key] !== key);
  if (looksIndonesian && !(key in EN)) problems.missing.push(`(needs English) "${key}"`);
  if (!looksIndonesian && !(key in ID) && !(key in EN && EN[key] === key)) {
    problems.missing.push(`(needs Indonesian) "${key}"`);
  }
}

const backendFiles = [
  "src/thesis-students/thesis-students.service.ts",
  "src/thesis-students/thesis-students.controller.ts",
  "src/schedule-activities/schedule-activities.service.ts",
  "src/plagiarism-checks/plagiarism-checks.service.ts",
  "src/feedback-reports/feedback-reports.service.ts",
  "src/user-account/user-settings.service.ts",
  "src/user-account/user-sessions.service.ts",
  "src/user-account/user-mfa.service.ts",
  "src/user-account/user-service.guard.ts",
  "src/perwalian/perwalian.service.ts",
  "src/thesis-students/dto/create-thesis-student-request.dto.ts",
];
for (const file of backendFiles) {
  const full = join(backendRoot, file);
  if (existsSync(full)) scanMessages(full, isExceptionCall, "backend");
}
const dtoDir = join(backendRoot, "src/thesis-students/dto");
if (existsSync(dtoDir)) {
  for (const file of walk(dtoDir)) {
    scanMessages(
      file,
      (node) => ts.isPropertyAssignment(node) && node.name.getText() === "message",
      "backend-dto",
    );
  }
}
for (const file of walk(join(root, "src/app/api"))) scanMessages(file, isMessageProp, "bff");
for (const file of walk(join(root, "src/lib"))) scanMessages(file, isMessageProp, "bff");

const report = (title, list) => {
  if (list.length === 0) return;
  console.log(`\n${title} (${list.length})`);
  for (const line of [...new Set(list)]) console.log("  " + line);
};
report("Used in t() but missing from the English dictionary", problems.missing);
report("Indonesian text not wrapped in t()", problems.raw);
report("Server messages with no English entry", problems.messages);

const unused = Object.keys(EN).filter((key) => !usedKeys.has(key) && !/\{/.test(key)).length;
console.log(
  `\nDictionary: ${Object.keys(EN).length} entries; ${usedKeys.size} sentences used in t() (${unused} keys are only reached via data values / server messages).`,
);
const total = problems.missing.length + problems.raw.length + problems.messages.length;
console.log(total === 0 ? "i18n check passed." : `i18n check FAILED: ${total} problem(s).`);
process.exit(total === 0 ? 0 : 1);
