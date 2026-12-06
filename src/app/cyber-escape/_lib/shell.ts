// The forensic station's terminal, the page's side: what the screen keeps (lines, history, working folder),
// and the small text operations of a shell (Tab, Ctrl+W, Ctrl+R). Pure functions, no file of the case: the
// files live on the server (_lib/server/terminal.ts), which answers every line and every Tab.

export const HOME = "/home/archiviste";
export const CASE = `${HOME}/cas-0417`;

/** sessionStorage, declared in conforme/_lib/legal.ts. */
export const TERMINAL_KEY = "cyber-escape-terminal-v2";
/** Lines kept on screen and in storage. */
export const KEEP = 300;

/** in: a line typed, with the folder it was typed in; sys: the machine talking (boot, kernel). */
export type Line = { kind: "in" | "out" | "err" | "sys"; text: string; cwd?: string; id?: number };
export type Saved = { lines: Line[]; past: string[]; cwd: string; intro: boolean };

const KINDS = new Set(["in", "out", "err", "sys"]);
const isLine = (value: unknown): value is Line =>
  !!value && typeof value === "object" && KINDS.has((value as Line).kind) && typeof (value as Line).text === "string";

/** What sessionStorage held: the current shape, or the old bare array of lines, or nothing usable. */
export function readSaved(raw: string | null): Saved {
  const empty: Saved = { lines: [], past: [], cwd: CASE, intro: false };
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return { ...empty, lines: parsed.filter(isLine).slice(-KEEP), intro: parsed.length > 0 };
    if (!parsed || typeof parsed !== "object") return empty;
    const data = parsed as Partial<Saved>;
    return {
      lines: Array.isArray(data.lines) ? data.lines.filter(isLine).slice(-KEEP) : [],
      past: Array.isArray(data.past) ? data.past.filter((p): p is string => typeof p === "string").slice(-50) : [],
      cwd: typeof data.cwd === "string" && data.cwd.startsWith("/") ? data.cwd : CASE,
      intro: data.intro === true,
    };
  } catch {
    return empty;
  }
}

/** The folder as the prompt shows it. */
export const tilde = (path: string) => (path === HOME ? "~" : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path);

export function commonPrefix(words: readonly string[]): string {
  if (words.length === 0) return "";
  let prefix = words[0];
  for (const word of words.slice(1)) {
    while (!word.startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

/** The last word of what is before the caret. */
export const lastWord = (before: string) => before.slice(before.search(/\S*$/));

/**
 * Tab, given the server's candidates for the last word before the caret: the new text before the caret, and
 * the choices to list when they share nothing more than what is typed (zsh lists them at once).
 */
export function applyCompletion(before: string, candidates: readonly string[]): { before: string; list: string[] | null } {
  const word = lastWord(before);
  const head = before.slice(0, before.length - word.length);
  if (candidates.length === 0) return { before, list: null };
  if (candidates.length === 1) {
    const only = candidates[0];
    return { before: `${head}${only}${only.endsWith("/") ? "" : " "}`, list: null };
  }
  const prefix = commonPrefix(candidates);
  if (prefix.length > word.length) return { before: `${head}${prefix}`, list: null };
  return { before, list: candidates.map((c) => c.replace(/\/$/, "").split("/").pop() + (c.endsWith("/") ? "/" : "")) };
}

/** Names in columns, as a shell lists them, within `width` characters. */
export function columns(names: readonly string[], width: number): string {
  if (names.length === 0) return "";
  const cell = Math.max(...names.map((n) => n.length)) + 2;
  const perRow = Math.max(1, Math.floor(width / cell));
  const rows: string[] = [];
  for (let i = 0; i < names.length; i += perRow) {
    rows.push(
      names
        .slice(i, i + perRow)
        .map((n) => n.padEnd(cell))
        .join("")
        .trimEnd(),
    );
  }
  return rows.join("\n");
}

/** Ctrl+W: the word before the caret goes, with the spaces after it. */
export function deleteWordBefore(text: string, caret: number): { text: string; caret: number } {
  const before = text.slice(0, caret).replace(/\S*\s*$/, "");
  return { text: before + text.slice(caret), caret: before.length };
}

/** Ctrl+R: the most recent line of the history before `from` that contains the query, or -1. */
export function searchHistory(past: readonly string[], query: string, from = past.length): number {
  if (!query) return -1;
  for (let i = Math.min(from, past.length) - 1; i >= 0; i -= 1) if (past[i].includes(query)) return i;
  return -1;
}

/** `history`, numbered like a shell does. */
export const numbered = (past: readonly string[]) => past.map((line, i) => `${String(i + 1).padStart(5)}  ${line}`).join("\n");
