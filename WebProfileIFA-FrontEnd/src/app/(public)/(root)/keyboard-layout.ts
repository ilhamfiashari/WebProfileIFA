/**
 * A tenkeyless (87-key, ANSI) mechanical keyboard layout in key units
 * (1 u = 19.05 mm). Rows follow the Cherry profile: row 0 is the function row,
 * row 5 the bottom (space) row. The function row and the navigation cluster
 * sit on their own blocks, as on a real TKL board.
 */
export type KeyKind = "alpha" | "mod" | "accent";
export type KeyDef = {
  /** Left edge in units from the left of the key field. */
  x: number;
  /** Top (back) edge in units from the back of the key field. */
  y: number;
  /** Width in units. */
  w: number;
  /** Sculpted profile row, 0 (function row) .. 5 (space row). */
  row: number;
  /** Legend as printed: one line, or `top\nbottom` for shifted symbols. */
  label: string;
  /** Short code used to map typed characters to the key. */
  code: string;
  kind: KeyKind;
};

/** Width and depth of the key field in units. */
export const KEY_FIELD = { width: 18.25, depth: 6.5 } as const;
export const KEY_UNIT = 0.01905;

const ROW_Y = [0, 1.5, 2.5, 3.5, 4.5, 5.5];

function row(
  keys: KeyDef[],
  rowIndex: number,
  startX: number,
  items: (readonly [string, string, number?, KeyKind?] | number)[],
) {
  let x = startX;
  for (const item of items) {
    if (typeof item === "number") {
      x += item;
      continue;
    }
    const [label, code, w = 1, kind = "alpha"] = item;
    keys.push({ x, y: ROW_Y[rowIndex], w, row: rowIndex, label, code, kind });
    x += w;
  }
}

function buildLayout() {
  const keys: KeyDef[] = [];
  row(keys, 0, 0, [
    ["Esc", "Escape", 1, "accent"],
    1,
    ["F1", "F1", 1, "mod"],
    ["F2", "F2", 1, "mod"],
    ["F3", "F3", 1, "mod"],
    ["F4", "F4", 1, "mod"],
    0.5,
    ["F5", "F5"],
    ["F6", "F6"],
    ["F7", "F7"],
    ["F8", "F8"],
    0.5,
    ["F9", "F9", 1, "mod"],
    ["F10", "F10", 1, "mod"],
    ["F11", "F11", 1, "mod"],
    ["F12", "F12", 1, "mod"],
    0.25,
    ["PrtSc", "PrintScreen", 1, "mod"],
    ["ScrLk", "ScrollLock", 1, "mod"],
    ["Pause", "Pause", 1, "mod"],
  ]);
  row(keys, 1, 0, [
    ["~\n`", "`"],
    ["!\n1", "1"],
    ["@\n2", "2"],
    ["#\n3", "3"],
    ["$\n4", "4"],
    ["%\n5", "5"],
    ["^\n6", "6"],
    ["&\n7", "7"],
    ["*\n8", "8"],
    ["(\n9", "9"],
    [")\n0", "0"],
    ["_\n-", "-"],
    ["+\n=", "="],
    ["Backspace", "Backspace", 2, "mod"],
    0.25,
    ["Ins", "Insert", 1, "mod"],
    ["Home", "Home", 1, "mod"],
    ["PgUp", "PageUp", 1, "mod"],
  ]);
  row(keys, 2, 0, [
    ["Tab", "Tab", 1.5, "mod"],
    ...[..."QWERTYUIOP"].map((c) => [c, c.toLowerCase()] as const),
    ["{\n[", "["],
    ["}\n]", "]"],
    ["|\n\\", "\\", 1.5],
    0.25,
    ["Del", "Delete", 1, "mod"],
    ["End", "End", 1, "mod"],
    ["PgDn", "PageDown", 1, "mod"],
  ]);
  row(keys, 3, 0, [
    ["Caps Lock", "CapsLock", 1.75, "mod"],
    ...[..."ASDFGHJKL"].map((c) => [c, c.toLowerCase()] as const),
    [":\n;", ";"],
    ["\"\n'", "'"],
    ["Enter", "Enter", 2.25, "accent"],
  ]);
  row(keys, 4, 0, [
    ["Shift", "ShiftLeft", 2.25, "mod"],
    ...[..."ZXCVBNM"].map((c) => [c, c.toLowerCase()] as const),
    ["<\n,", ","],
    [">\n.", "."],
    ["?\n/", "/"],
    ["Shift", "ShiftRight", 2.75, "mod"],
    1.25,
    ["↑", "ArrowUp", 1, "mod"],
  ]);
  row(keys, 5, 0, [
    ["Ctrl", "ControlLeft", 1.25, "mod"],
    ["Win", "Meta", 1.25, "mod"],
    ["Alt", "AltLeft", 1.25, "mod"],
    ["", " ", 6.25],
    ["Alt", "AltRight", 1.25, "mod"],
    ["Fn", "Fn", 1.25, "mod"],
    ["Menu", "ContextMenu", 1.25, "mod"],
    ["Ctrl", "ControlRight", 1.25, "mod"],
    0.25,
    ["←", "ArrowLeft", 1, "mod"],
    ["↓", "ArrowDown", 1, "mod"],
    ["→", "ArrowRight", 1, "mod"],
  ]);
  return keys;
}

export const KEYBOARD_KEYS: readonly KeyDef[] = buildLayout();

const SHIFTED: Record<string, string> = {
  "~": "`",
  "!": "1",
  "@": "2",
  "#": "3",
  $: "4",
  "%": "5",
  "^": "6",
  "&": "7",
  "*": "8",
  "(": "9",
  ")": "0",
  _: "-",
  "+": "=",
  "{": "[",
  "}": "]",
  "|": "\\",
  ":": ";",
  '"': "'",
  "<": ",",
  ">": ".",
  "?": "/",
};

const byCode = new Map(KEYBOARD_KEYS.map((key, index) => [key.code, index]));
export const SHIFT_KEY = byCode.get("ShiftLeft") ?? 0;
export const ENTER_KEY = byCode.get("Enter") ?? 0;
export const BACKSPACE_KEY = byCode.get("Backspace") ?? 0;

/**
 * The keys a typed character needs: its key, plus Shift for capitals and
 * shifted symbols. Characters the layout has no key for map to nothing.
 */
export function keysForChar(char: string): number[] {
  if (char === "\n") return [ENTER_KEY];
  if (char === "\b") return [BACKSPACE_KEY];
  const lower = char.toLowerCase();
  const direct = byCode.get(lower);
  if (direct !== undefined) return char !== lower ? [direct, SHIFT_KEY] : [direct];
  const base = SHIFTED[char];
  const shifted = base === undefined ? undefined : byCode.get(base);
  return shifted === undefined ? [] : [shifted, SHIFT_KEY];
}
