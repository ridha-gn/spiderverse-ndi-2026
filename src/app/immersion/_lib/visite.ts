// « Visiter à deux »: friends walk through the 3D museum together and see each other. Plain rules shared by the
// page and the server (src/app/api/visite/): the visit code, who may join, what a visitor sends about where they
// are, how long anything is kept, and the words that explain a refusal. No three.js, no database here.
//
// Only presence is shared: where a visitor stands, which way they look, and whether they walk, run, slide or hold
// a light. Each visitor keeps their own quest, badge, level and MVP card; their sounds and the museum's voices stay
// on their own device.

import type { DuoPost } from "./duo/duo-rules";
import { VISITOR_ALPHABET, checkName } from "./visitor";

/** Four characters of the visitor ID's alphabet (no 0, 1, I or O): `K7QP`. 32⁴ ≈ a million codes. */
export const VISIT_CODE_LENGTH = 4;
/** At most this many visitors in one visit, the one who created it included. */
export const MAX_VISITORS = 4;

/** Milliseconds. Everything the page and the server agree on about time. */
export const VISIT_TIMES = {
  /** Between two updates while someone moves (≈ 4–5 a second). */
  active: 220,
  /** Between two updates during « Le Mur à deux » (≈ 7 a second): a save reaches the partner quickly. */
  duo: 150,
  /** Between two updates while nobody moves: a friend who starts walking is seen within about a second. */
  still: 700,
  /** While the tab is hidden: just enough to keep the seat. */
  hidden: 15_000,
  /** After a failed update, before trying again. */
  retry: 2000,
  /** Remote visitors are drawn this far in the past, so there are always two updates to move between. */
  delay: 320,
  /** A visitor quiet for this long starts to fade out… */
  fadeFrom: 5000,
  /** …and is gone at this age. The server stops sending them a little later. */
  fadeTo: 8000,
  /** A seat quiet for this long is free again: a closed tab does not keep the visit full. */
  seat: 60_000,
  /** A visit in which nobody has moved for this long has expired: its code is refused. */
  visit: 15 * 60_000,
  /** Rows quiet for this long are deleted. */
  retention: 60 * 60_000,
} as const;

/** Where a visitor is: the area (`accueil`, `rotonde`, a room's slug…), the feet, the way they look, and what they do. */
export type Pose = {
  area: string;
  x: number;
  /** Height of the feet. */
  y: number;
  z: number;
  /** The camera's yaw: 0 looks towards −z. */
  yaw: number;
  walking: boolean;
  running: boolean;
  sliding: boolean;
  /** The flashlight: off, white or ultraviolet. */
  light: "off" | "white" | "uv";
};

/**
 * Another visitor of the same visit, as the server sends them. `age`: milliseconds since their last update.
 * `game`: their side of « Le Mur à deux » when they play it (sent only while their row is under 15 s old).
 */
export type Companion = Pose & { seat: number; name: string; age: number; game?: DuoPost; signal?: SignalHeard };

/** One step of a direct link (WebRTC) being set up between two visitors: an offer or its answer, for one peer. */
export type SignalMessage = { for: string; kind: "offer" | "answer"; n: number; sdp: string };
/** A chat message's copy through the server (for the pairs without a direct link). */
export type Said = { id: string; t: number; text: string };
/** What a page posts beside its pose: its peer id, a message per seat it is linking with, its last chat messages. */
export type SignalPost = { v: 1; id: string; to: Record<string, SignalMessage>; said: Said[] };
/** What each companion gets of it: only the message meant for their seat. */
export type SignalHeard = { id: string; msg?: SignalMessage; said: Said[] };
/** Limits: the whole post (bytes of JSON), one session description, one chat message, how many are kept. */
export const SIGNAL_MAX = 40_000;
export const SDP_MAX = 12_000;
export const CHAT_MAX = 240;
export const SAID_MAX = 5;

/** A player's side of « Le Mur à deux » is passed on only while this fresh (ms). */
export const GAME_FRESH = 15_000;
/** And never bigger than this (bytes of JSON). */
export const GAME_MAX = 8192;

/** Why a visit cannot be joined (or can no longer be updated). */
export type Refusal = "unknown" | "expired" | "full" | "gone";

/** The words for each refusal, shown to the visitor. */
export const REFUSALS: Record<Refusal, string> = {
  unknown: "Ce code de visite est inconnu. Vérifiez-le auprès de la personne qui vous a invité.",
  expired: "Cette visite à deux a expiré : personne ne s’y est déplacé depuis un quart d’heure. Demandez un nouveau lien.",
  full: `Cette visite est complète : ${MAX_VISITORS} visiteurs s’y promènent déjà.`,
  gone: "La visite à deux est terminée pour vous : vous en êtes sorti ou vous êtes resté absent trop longtemps.",
};

/** The colours of the four seats (the coat of the visitor's character, the dot beside their name). */
export const SEAT_COLOURS = [
  { name: "turquoise", hex: "#14B8A6" },
  { name: "ambre", hex: "#F59E0B" },
  { name: "violet", hex: "#8B5CF6" },
  { name: "corail", hex: "#F43F5E" },
] as const;

export const seatColour = (seat: number) => SEAT_COLOURS[((seat % MAX_VISITORS) + MAX_VISITORS) % MAX_VISITORS];

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** A new visit code, `K7QP`: 4 characters drawn at random, 5 bits each. */
export function newVisitCode(random: (n: number) => Uint8Array = randomBytes): string {
  return Array.from(random(VISIT_CODE_LENGTH), (byte) => VISITOR_ALPHABET[byte & 31]).join("");
}

/** A visit code as typed or found in a link: case and spaces do not matter. Null when it cannot be one. */
export function normaliseVisitCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  if (code.length !== VISIT_CODE_LENGTH || [...code].some((c) => !VISITOR_ALPHABET.includes(c))) return null;
  return code;
}

/** The secret a visitor's tab holds for its seat: 128 random bits in hex. Only its hash is stored. */
export function newSeatToken(random: (n: number) => Uint8Array = randomBytes): string {
  return Array.from(random(16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const isSeatToken = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);

/** The first name shown above a visitor's head: the badge's rules (letters only, 24 characters at most). */
export const checkVisitName = checkName;

/** A visitor's area id is a plain word: what the engine calls its areas. */
const AREA = /^[a-z0-9-]{1,40}$/;
/** No area of the museum is this far from its centre. */
const FAR = 500;
const LIGHTS = ["off", "white", "uv"] as const;

const finite = (value: unknown, limit: number): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

/** What a page sent as its pose, checked and rounded; null when anything is missing, out of range or unexpected. */
export function checkPose(input: unknown): Pose | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const p = input as Record<string, unknown>;
  if (typeof p.area !== "string" || !AREA.test(p.area)) return null;
  if (!finite(p.x, FAR) || !finite(p.y, FAR) || !finite(p.z, FAR) || !finite(p.yaw, 1000)) return null;
  if (typeof p.light !== "string" || !(LIGHTS as readonly string[]).includes(p.light)) return null;
  for (const flag of ["walking", "running", "sliding"] as const) if (typeof p[flag] !== "boolean") return null;
  const yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
  return {
    area: p.area,
    x: round(p.x),
    y: round(p.y),
    z: round(p.z),
    yaw: round(yaw, 3),
    walking: p.walking as boolean,
    running: p.running as boolean,
    sliding: p.sliding as boolean,
    light: p.light as Pose["light"],
  };
}

/** The flags of a pose in one small number, for the database. */
export function packFlags(pose: Pick<Pose, "walking" | "running" | "sliding" | "light">): number {
  return (pose.walking ? 1 : 0) | (pose.running ? 2 : 0) | (pose.sliding ? 4 : 0) | (LIGHTS.indexOf(pose.light) << 3);
}

export function unpackFlags(flags: number): Pick<Pose, "walking" | "running" | "sliding" | "light"> {
  return { walking: (flags & 1) !== 0, running: (flags & 2) !== 0, sliding: (flags & 4) !== 0, light: LIGHTS[(flags >> 3) & 3] ?? "off" };
}

/** Where a new visitor stands before their first update: at the reception, where every visit starts. */
export const START_POSE: Pose = { area: "accueil", x: 0, y: 0, z: 0, yaw: 0, walking: false, running: false, sliding: false, light: "off" };

/** A seat of a visit as the server knows it: which seat, and when it was last updated. */
export type SeatRow = { seat: number; updatedAt: Date };

/**
 * Can someone join this visit now, and on which seat? No seat at all: the code is unknown. Nobody has moved for
 * a quarter of an hour: it has expired. Every seat updated within the last minute: it is full. Otherwise the
 * lowest seat that is free, or whose visitor has been quiet for a minute.
 */
export function seatFor(rows: readonly SeatRow[], now: Date): { ok: true; seat: number } | { ok: false; reason: Exclude<Refusal, "gone"> } {
  if (rows.length === 0) return { ok: false, reason: "unknown" };
  const latest = Math.max(...rows.map((r) => r.updatedAt.getTime()));
  if (now.getTime() - latest > VISIT_TIMES.visit) return { ok: false, reason: "expired" };
  for (let seat = 0; seat < MAX_VISITORS; seat += 1) {
    const row = rows.find((r) => r.seat === seat);
    if (!row || now.getTime() - row.updatedAt.getTime() > VISIT_TIMES.seat) return { ok: true, seat };
  }
  return { ok: false, reason: "full" };
}

/**
 * Where a visitor's character stands in front of the wall's screen, in metres from its centre: one place per
 * seat, side by side. The eyes of whoever plays stay at the centre (the best view), so nobody stands there.
 */
export function standSlot(seat: number): number {
  const slots = [-0.6, 0.6, -1.8, 1.8];
  return slots[((seat % MAX_VISITORS) + MAX_VISITORS) % MAX_VISITORS];
}

/** How visible a companion's character is this far (metres, on the floor) from this visitor's eyes: never a face against the screen. */
export function closeUp(distance: number): number {
  return Math.min(1, Math.max(0, (distance - 0.7) / 0.4));
}

/** How visible a companion is at this age (ms since their last update): 1, then fading out, then 0. */
export function presence(age: number): number {
  if (age <= VISIT_TIMES.fadeFrom) return 1;
  if (age >= VISIT_TIMES.fadeTo) return 0;
  return 1 - (age - VISIT_TIMES.fadeFrom) / (VISIT_TIMES.fadeTo - VISIT_TIMES.fadeFrom);
}

/** One pose received, and when it was true (ms, the page's own clock: when it arrived minus its age). */
export type Sample = Pose & { at: number };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** From angle a to angle b the short way round. */
export function lerpAngle(a: number, b: number, k: number): number {
  const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + turn * k;
}

/**
 * Where a companion is drawn at time `t`: between the two samples around it, so they glide between updates.
 * Before the first, the first; after the last, the last (no guessing ahead). A change of area is never blended.
 */
export function sampleAt(samples: readonly Sample[], t: number): Sample | null {
  if (samples.length === 0) return null;
  if (t <= samples[0].at) return samples[0];
  const last = samples[samples.length - 1];
  if (t >= last.at) return last;
  for (let i = 1; i < samples.length; i += 1) {
    const b = samples[i];
    if (t > b.at) continue;
    const a = samples[i - 1];
    if (a.area !== b.area || b.at === a.at) return b;
    const k = (t - a.at) / (b.at - a.at);
    return { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: lerpAngle(a.yaw, b.yaw, k), at: t };
  }
  return last;
}

/** Adds a sample to a companion's list, kept in time order and short. Same time as the last one: ignored. */
export function addSample(samples: Sample[], sample: Sample, keep = 12): Sample[] {
  const last = samples[samples.length - 1];
  if (last && sample.at <= last.at + 1) return samples;
  const next = [...samples, sample];
  return next.length > keep ? next.slice(next.length - keep) : next;
}

/** The address of a visit, to share: `https://…/immersion?visite=K7QP`. */
export function visitLink(origin: string, code: string): string {
  return `${origin}/immersion?visite=${code}`;
}

/**
 * How long to wait before the next update: quicker still during « Le Mur à deux » (`duo`), quick while anyone
 * moves, slow when all stand still, rare in a hidden tab.
 */
export function nextDelay(moving: boolean, hidden: boolean, duo = false): number {
  if (hidden) return VISIT_TIMES.hidden;
  if (duo) return VISIT_TIMES.duo;
  return moving ? VISIT_TIMES.active : VISIT_TIMES.still;
}

const PHASES = ["invite", "accept", "refuse", "play", "over", "leave"] as const;
const FACT_KINDS = new Set(["h", "t", "l", "c", "b", "s", "n"]);
/** A brick, ball or item id: what the wall names them (`planete-01`, `L0-1`, `photo:planete-01`, `eraser:3`). */
const GAME_ID = /^[A-Za-z0-9:_-]{1,48}$/;
/** Match times and server times both fit (ms since 1970 for `startAt`, ms since the start for the rest). */
const TIME = 1e14;

const plain = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const only = (o: Record<string, unknown>, keys: readonly string[]) => Object.keys(o).every((k) => keys.includes(k));
const seatOk = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < MAX_VISITORS;
const idOk = (value: unknown) => typeof value === "string" && GAME_ID.test(value);
const time = (value: unknown) => finite(value, TIME);

function factOk(f: unknown): boolean {
  if (!Array.isArray(f) || !FACT_KINDS.has(f[0])) return false;
  if (f[0] === "b") return f.length === 3 && time(f[1]) && seatOk(f[2]);
  if (f[0] === "h") return f.length === 5 && idOk(f[1]) && time(f[2]) && seatOk(f[3]) && Number.isInteger(f[4]) && f[4] >= 0 && f[4] < 1000;
  return f.length === 4 && idOk(f[1]) && time(f[2]) && seatOk(f[3]);
}

function ballOk(b: unknown): boolean {
  if (!plain(b) || !only(b, ["ball", "seq", "by", "t", "x", "y", "vx", "vy", "contact"])) return false;
  return idOk(b.ball) && Number.isInteger(b.seq) && finite(b.seq, 1e6) && seatOk(b.by) && time(b.t) && time(b.contact) && ["x", "y", "vx", "vy"].every((k) => finite(b[k], 1e5));
}

/**
 * What a page sent as its side of « Le Mur à deux »: kept as it is when well formed and at most 8 KB, null when
 * there is none (or `null`, which clears it), "invalid" otherwise. The partner's page reads it as sent, so nothing
 * unexpected may pass: every field is checked, and no other field is allowed.
 */
export function checkGame(input: unknown): DuoPost | null | "invalid" {
  if (input === undefined || input === null) return null;
  if (!plain(input)) return "invalid";
  if (JSON.stringify(input).length > GAME_MAX) return "invalid";
  const g = input;
  if (!only(g, ["v", "header", "phase", "paddle", "balls", "facts", "pauses", "slow", "gone"]) || g.v !== 1) return "invalid";
  const h = g.header;
  if (!plain(h) || !only(h, ["match", "host", "guest", "slow", "startAt"])) return "invalid";
  if (typeof h.match !== "string" || !/^[0-9a-f]{12}$/.test(h.match) || !seatOk(h.host) || !seatOk(h.guest) || typeof h.slow !== "boolean" || !time(h.startAt)) return "invalid";
  if (typeof g.phase !== "string" || !(PHASES as readonly string[]).includes(g.phase)) return "invalid";
  const p = g.paddle;
  if (!plain(p) || !only(p, ["x", "w"]) || !finite(p.x, 1e4) || !finite(p.w, 1e4)) return "invalid";
  if (!Array.isArray(g.balls) || g.balls.length > 16 || !g.balls.every(ballOk)) return "invalid";
  if (!Array.isArray(g.facts) || !g.facts.every(factOk)) return "invalid";
  const pausesOk = (q: unknown) => Array.isArray(q) && q.length === 2 && time(q[0]) && (q[1] === null || time(q[1]));
  if (!Array.isArray(g.pauses) || g.pauses.length > 64 || !g.pauses.every(pausesOk)) return "invalid";
  if (typeof g.slow !== "boolean" || (g.gone !== undefined && !seatOk(g.gone))) return "invalid";
  return input as DuoPost;
}

const PEER_ID = /^[a-z0-9]{8,24}$/;
const saidOk = (m: unknown) =>
  plain(m) && only(m, ["id", "t", "text"]) && typeof m.id === "string" && /^[a-z0-9]{1,12}$/.test(m.id) && time(m.t) && typeof m.text === "string" && m.text.length > 0 && m.text.length <= CHAT_MAX;
const messageOk = (m: unknown) =>
  plain(m) &&
  only(m, ["for", "kind", "n", "sdp"]) &&
  typeof m.for === "string" &&
  PEER_ID.test(m.for) &&
  (m.kind === "offer" || m.kind === "answer") &&
  Number.isInteger(m.n) &&
  (m.n as number) >= 0 &&
  (m.n as number) < 1000 &&
  typeof m.sdp === "string" &&
  m.sdp.length > 0 &&
  m.sdp.length <= SDP_MAX;

/**
 * What a page sent to set up its direct links (and its chat's copy): kept when well formed, null when there is
 * none, "invalid" otherwise. The other pages read it as sent, so every field is checked and no other is allowed.
 */
export function checkSignal(input: unknown): SignalPost | null | "invalid" {
  if (input === undefined || input === null) return null;
  if (!plain(input)) return "invalid";
  if (JSON.stringify(input).length > SIGNAL_MAX) return "invalid";
  if (!only(input, ["v", "id", "to", "said"]) || input.v !== 1) return "invalid";
  if (typeof input.id !== "string" || !PEER_ID.test(input.id)) return "invalid";
  const to = input.to;
  if (!plain(to) || !Object.keys(to).every((seat) => /^[0-3]$/.test(seat)) || !Object.values(to).every(messageOk)) return "invalid";
  if (!Array.isArray(input.said) || input.said.length > SAID_MAX || !input.said.every(saidOk)) return "invalid";
  return input as SignalPost;
}

/** The part of a visitor's signal that the visitor at `seat` may read. */
export function signalFor(signal: SignalPost, seat: number): SignalHeard {
  const msg = signal.to[String(seat)];
  return { id: signal.id, ...(msg ? { msg } : {}), said: signal.said };
}
