// Server only. The player's progress lives in a signed, httpOnly cookie: the page's JavaScript can neither
// read it nor change it, and the server refuses one whose signature does not match (HMAC-SHA-256 with the
// game's key). Nothing about a player is stored on the server: no account, no database, no name.
//
// The cookie holds what the server needs to judge the next move: when the game started, the wrong answers,
// the hints asked, which steps are done, the state of the forensic station's USB dock. It never holds an
// answer: those are derived from the key (secrets.ts) each time.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { CHALLENGE_IDS, EMPTY_VIEW, EVIDENCE_LABEL, RULES, type ChallengeId, type DockState, type EscapeView, type Evidence, type EvidenceId, type Stage } from "../game";
import { derive, type Puzzle } from "./secrets";
import { hintTexts } from "./hints";

export type State = {
  v: 2;
  /** A random id, only to tell two games apart in the logs. */
  id: string;
  /** When the player entered the room (ms), or null before. */
  t0: number | null;
  /** No-timer mode: the meter is frozen at `frozen`. */
  nt: boolean;
  frozen: number;
  wrong: number;
  hints: Record<ChallengeId, number>;
  stage: Stage;
  dock: DockState;
  /** Addresses the player blocked at the firewall (at most a few). */
  fw: string[];
  /** When the exit door opened (ms). */
  fin: number | null;
  jury: boolean;
};

export function freshState(id = randomBytes(6).toString("hex")): State {
  return {
    v: 2,
    id,
    t0: null,
    nt: false,
    frozen: 100,
    wrong: 0,
    hints: { web: 0, forensics: 0, network: 0 },
    stage: { ...EMPTY_VIEW.stage },
    dock: { ...EMPTY_VIEW.dock },
    fw: [],
    fin: null,
    jury: false,
  };
}

// ---- The meter and the score -----------------------------------------------------------------

/** Seconds played, stopped when the door opens. */
export function elapsed(state: State, now: number): number {
  if (state.t0 === null) return 0;
  return Math.max(0, ((state.fin ?? now) - state.t0) / 1000);
}

/** The Oblivion Meter, 0–100: time and wrong answers wear it down; in no-timer mode it does not move. */
export function meter(state: State, now: number): number {
  if (state.t0 === null) return 100;
  if (state.nt) return state.frozen;
  const value = 100 - (elapsed(state, now) / RULES.duration) * 100 - state.wrong * RULES.wrongPenalty;
  return Math.max(0, Math.min(100, value));
}

export const failed = (state: State, now: number) => state.t0 !== null && state.fin === null && meter(state, now) <= 0;

/** The final score: the seconds left, plus 300 per challenge. Hints are free and never change it. */
export function score(state: State, now: number) {
  const remaining = state.nt ? 0 : Math.round((meter(state, now) / 100) * RULES.duration);
  return { score: remaining + CHALLENGE_IDS.length * RULES.challengeBonus, remaining, seconds: Math.round(elapsed(state, now)) };
}

const EVIDENCE_LABELS: Record<EvidenceId, string> = {
  login: "Identifiant de la conservatrice",
  password: "Mot de passe de la conservatrice",
  brick: "Brique qui cache la clé",
  usb: "Clé USB",
  ip: "Adresse de L’Effaceur",
  sessionKey: "Clé de session de L’Effaceur",
  code: "Code d’arrêt d’urgence",
};

/**
 * The values the player has earned in play, for « Preuves trouvées ». Nothing before its step is solved, and
 * nothing at all after the judges' shortcut: the code is then read in the firewall's logs, as the guide says.
 */
export function earnedEvidence(state: State, p: Puzzle): Evidence[] {
  if (state.jury) return [];
  const found: [EvidenceId, string][] = [];
  if (state.stage.web) found.push(["login", p.curatorLogin], ["password", p.curatorPassword], ["brick", String(p.brick)]);
  if (state.stage.gate) found.push(["usb", EVIDENCE_LABEL]);
  if (state.stage.forensics) found.push(["ip", p.eraserIp], ["sessionKey", p.sessionKey]);
  if (state.stage.network) found.push(["code", p.shutdownCode]);
  return found.map(([id, value]) => ({ id, label: EVIDENCE_LABELS[id], value }));
}

/** What the page may know: the values already earned, and only the hints already asked for. */
export function toView(state: State, now: number, p: Puzzle): EscapeView {
  const lost = failed(state, now);
  const over = lost || state.fin !== null;
  const texts = hintTexts();
  return {
    started: state.t0 !== null,
    elapsed: Math.round(elapsed(state, now)),
    noTimer: state.nt,
    meter: Math.round(meter(state, now) * 100) / 100,
    drain: state.t0 === null || state.nt || over ? 0 : 100 / RULES.duration,
    failed: lost,
    stage: { ...state.stage },
    dock: { ...state.dock },
    hints: {
      web: texts.web.slice(0, state.hints.web),
      forensics: texts.forensics.slice(0, state.hints.forensics),
      network: texts.network.slice(0, state.hints.network),
    },
    wrong: state.wrong,
    result: state.fin !== null && !state.jury ? score(state, now) : null,
    jury: state.jury,
    evidence: earnedEvidence(state, p),
  };
}

// ---- The cookie --------------------------------------------------------------------------------

export const COOKIE = process.env.NODE_ENV === "production" ? "__Host-cyber-escape" : "cyber-escape";
const MAX_AGE = 7 * 24 * 3600;
const COOKIE_MAX = 1500;
/** Rules the player may add at the firewall. */
export const FW_MAX = 6;

const b64 = (buffer: Buffer) => buffer.toString("base64url");
const sign = (key: Buffer, body: string) => createHmac("sha256", derive(key, "session")).update(body).digest();

export function seal(state: State, key: Buffer): string {
  const body = b64(Buffer.from(JSON.stringify(state)));
  return `${body}.${b64(sign(key, body))}`;
}

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isCount = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
const isTime = (v: unknown): v is number | null => v === null || (typeof v === "number" && Number.isFinite(v) && v > 0);

/** The state in a cookie, if its signature is ours and its shape is right; otherwise null (a fresh game). */
export function unseal(value: string | undefined, key: Buffer): State | null {
  if (!value || value.length > COOKIE_MAX) return null;
  const [body, mac, extra] = value.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = sign(key, body);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const raw = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<State>;
    const s = raw.stage as Partial<Stage> | undefined;
    const d = raw.dock as Partial<DockState> | undefined;
    const h = raw.hints as Partial<Record<ChallengeId, unknown>> | undefined;
    if (raw.v !== 2 || typeof raw.id !== "string" || !isTime(raw.t0 ?? null) || !isTime(raw.fin ?? null)) return null;
    if (!s || !d || !h || !isBool(raw.nt) || !isBool(raw.jury) || !isCount(raw.wrong, 10_000)) return null;
    if (typeof raw.frozen !== "number" || raw.frozen < 0 || raw.frozen > 100) return null;
    if (![s.web, s.gate, s.forensics, s.network, s.exit, d.plugged, d.extracted, d.unzipped].every(isBool)) return null;
    if (!(d.mounted === null || d.mounted === "ro" || d.mounted === "rw")) return null;
    if (!CHALLENGE_IDS.every((id) => isCount(h[id], RULES.hintsPerChallenge))) return null;
    if (!Array.isArray(raw.fw) || raw.fw.length > FW_MAX || !raw.fw.every((ip) => typeof ip === "string" && ip.length <= 15)) return null;
    return raw as State;
  } catch {
    return null;
  }
}

export function cookieHeader(state: State, key: Buffer): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${seal(state, key)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${secure}`;
}

export function readCookie(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return undefined;
}
