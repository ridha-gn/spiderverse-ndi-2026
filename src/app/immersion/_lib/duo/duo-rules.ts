// « Le Mur à deux » (docs/superpowers/specs/2026-12-07-mur-a-deux-design.md): the rules both PCs share.
//
// Each player publishes their own state (`DuoPost`) on the shared visit's presence request: their paddle, the
// trajectories of the balls they last touched, and the list of what they did (`Fact`). Nobody publishes the
// score: each PC merges both lists and computes everything from them with `tally()`, a pure function, so the
// two screens cannot disagree once they have heard the same facts. A late fact (a save heard after the loss)
// simply changes the outcome: nothing here is a running counter.
//
// No drawing, no three.js, no network here, so the tests can play whole matches.

import { MAX_COMBO, POINTS, POWERS, type BrickSpec, type Kind } from "../../../(app)/mur/_lib/wall";

export type Seat = number;

/**
 * A ball's path since its last change: where it was at match time `t` (ms since `startAt`) and its velocity
 * (field units per second). `seq` grows at every change; `by` is who made it (the owner: the last player whose
 * paddle touched the ball, or who launched it); `contact` is the match time of the touch or launch behind it.
 */
export type Trajectory = { ball: string; seq: number; by: Seat; t: number; x: number; y: number; vx: number; vy: number; contact: number };

/**
 * What a player did, compact (a post holds every one of them), times in ms since `startAt`:
 * - `h`: their ball hit a brick (`rally`: bricks this ball broke since its last paddle touch, this one included,
 *   0 when the hit did not break it);
 * - `t`: their paddle touched a ball;
 * - `l`: a ball they owned fell (`t` is when it crossed the paddle line);
 * - `c`: their paddle caught a falling item (a photo, a bonus, an eraser);
 * - `b`: their ball hit L'Effaceur;
 * - `s`: they launched a ball from their paddle;
 * - `n`: « Fusée réutilisable » sent their falling ball back up instead of losing it.
 */
export type Fact =
  | ["h", brick: string, t: number, by: Seat, rally: number]
  | ["t", ball: string, t: number, seat: Seat]
  | ["l", ball: string, t: number, by: Seat]
  | ["c", item: string, t: number, seat: Seat]
  | ["b", t: number, by: Seat]
  | ["s", ball: string, t: number, seat: Seat]
  | ["n", ball: string, t: number, seat: Seat];

/** The match, as the inviter set it: who plays, whether slowly, and when the first balls leave (server ms). */
export type DuoHeader = { match: string; host: Seat; guest: Seat; slow: boolean; startAt: number };

export type DuoPhase = "invite" | "accept" | "refuse" | "play" | "over" | "leave";

/** One player's published state. */
export type DuoPost = {
  v: 1;
  header: DuoHeader;
  phase: DuoPhase;
  /** Their paddle's centre and width (field units). */
  paddle: { x: number; w: number };
  /** The trajectories of the balls they own. */
  balls: Trajectory[];
  facts: Fact[];
  /** Their pauses, in server ms: [from, to], `to` null while it lasts. The match clock stops during them. */
  pauses: [number, number | null][];
  /** They play in slow mode (the accessibility setting): the match is slow if either does. */
  slow: boolean;
  /** The partner they dropped after a long silence: that partner's PC learns the match went on without it. */
  gone?: Seat;
};

const NORMAL = { hitsReal: 3, hitsFutur: 4, speed: 380 * 1.15, bossHp: 16 } as const;
const SLOW = { hitsReal: 2, hitsFutur: 3, speed: 270 * 1.15, bossHp: 10 } as const;

/** Everything a duo match agrees on (ms unless said otherwise). */
export const DUO = {
  normal: NORMAL,
  slow: SLOW,
  lives: 3,
  /** A lost ball comes back after the team breaks this many more cases. */
  rescueAfter: 5,
  /** Two cases broken by balls of different players this close together: « Combo à deux ». */
  duoComboWindow: 1000,
  /** The longest a ball waits on the paddle line for the partner's claim. */
  holdMax: 1200,
  /** A touch this close before a loss (or after it) cancels it: the save was made at the line. */
  touchGrace: 250,
  /** The partner is « silent » after this long without news, and out of the match after `dropAfter`. */
  quiet: 5000,
  dropAfter: 30_000,
  inviteFor: 20_000,
  /** 3-2-1 before the balls leave, at the start and after a life is lost. */
  countdown: 3000,
  /** The touches kept in a post: only the recent ones can cancel a loss. */
  touchesKept: 10_000,
  /** A post's size limit once written as JSON (bytes). */
  maxBytes: 8192,
} as const;

export const figures = (slow: boolean) => (slow ? DUO.slow : DUO.normal);

export type DuoWall = { bricks: { id: string; room: string; kind: Kind; year: number; max: number }[]; rooms: string[] };

/** The duo wall: every room's cases at once, one column per room, harder than solo. */
export function duoWall(specs: readonly BrickSpec[], rooms: readonly string[], slow: boolean): DuoWall {
  const f = figures(slow);
  const used = rooms.filter((room) => specs.some((s) => s.room === room));
  return {
    rooms: used,
    bricks: specs
      .filter((s) => used.includes(s.room))
      .map((s) => ({ id: s.id, room: s.room, kind: s.kind, year: s.year, max: s.kind === "futur" ? f.hitsFutur : f.hitsReal })),
  };
}

/**
 * Both players' trajectories, one per ball: the higher `seq` wins; at equal `seq` (two claims of the same
 * ball), the earlier contact, then the lower seat. Every PC picks the same one.
 */
export function mergeBalls(mine: readonly Trajectory[], theirs: readonly Trajectory[]): Map<string, Trajectory> {
  const out = new Map<string, Trajectory>();
  for (const t of [...mine, ...theirs]) {
    const had = out.get(t.ball);
    if (!had || beats(t, had)) out.set(t.ball, t);
  }
  return out;
}

function beats(a: Trajectory, b: Trajectory): boolean {
  if (a.seq !== b.seq) return a.seq > b.seq;
  if (a.contact !== b.contact) return a.contact < b.contact;
  return a.by < b.by;
}

const factTime = (f: Fact): number => (f[0] === "b" ? f[1] : f[2]);
const factSeat = (f: Fact): number => (f[0] === "b" ? f[2] : f[3]);
const factKey = (f: Fact): string => JSON.stringify(f);

/** Both players' facts in one list, each once, in time order (ties: the lower seat first, then a fixed order). */
export function mergeFacts(a: readonly Fact[], b: readonly Fact[]): Fact[] {
  const seen = new Map<string, Fact>();
  for (const f of [...a, ...b]) seen.set(factKey(f), f);
  return [...seen.values()].sort((x, y) => factTime(x) - factTime(y) || factSeat(x) - factSeat(y) || (factKey(x) < factKey(y) ? -1 : 1));
}

export type Tally = {
  score: number;
  lives: number;
  /** Hits left on each brick (0: broken). */
  left: Map<string, number>;
  /** Rooms whose cases are all broken, in the order they were cleared. */
  cleared: string[];
  /** Bricks broken, in order, with when and by whose ball. */
  breaks: { brick: string; t: number; by: Seat }[];
  combos: number;
  duoCombos: number;
  /** Balls launched and not lost (a loss cancelled by a late save does not count). */
  inPlay: Set<string>;
  lost: Set<string>;
  /** Items caught, each by its first catcher. */
  caught: Map<string, { t: number; seat: Seat }>;
  /** Lives lost so far, and when the last one was (null: none). */
  lifeLost: number;
  lifeLostAt: number | null;
  /** Lost balls waiting to come back: after `after` breaks in all, launched by `from` as ball `R<n>`. */
  rescues: { n: number; after: number; from: Seat; launched: boolean }[];
  bossHp: number;
  /** Every brick is broken (null: not yet). Then the balls leave the field until L'Effaceur comes. */
  wallDoneAt: number | null;
  /** « Fusée réutilisable » caught and not used yet. */
  nets: number;
  result: "jeu" | "gagne" | "perdu";
};

/**
 * Everything the match shows, computed from the merged facts alone. `bossFrom`: when L'Effaceur comes (match
 * ms, from `effaceurStart`), null while unknown; before it, the empty wall's balls and blows count for nothing.
 */
export function tally(facts: readonly Fact[], wall: DuoWall, header: DuoHeader, bossFrom: number | null = null): Tally {
  const f = figures(header.slow);
  const t: Tally = {
    score: 0,
    lives: DUO.lives,
    left: new Map(wall.bricks.map((b) => [b.id, b.max])),
    cleared: [],
    breaks: [],
    combos: 0,
    duoCombos: 0,
    inPlay: new Set(),
    lost: new Set(),
    caught: new Map(),
    lifeLost: 0,
    lifeLostAt: null,
    rescues: [],
    bossHp: f.bossHp,
    wallDoneAt: null,
    nets: 0,
    result: "jeu",
  };
  const roomOf = new Map(wall.bricks.map((b) => [b.id, b.room]));
  const owner = new Map<string, Seat>();
  // The last touch of each ball: a touch at or after (almost) a loss means the ball was saved at the line.
  const lastTouch = new Map<string, number>();
  for (const x of facts) if (x[0] === "t") lastTouch.set(x[1], Math.max(lastTouch.get(x[1]) ?? -Infinity, x[2]));
  const other = (seat: Seat) => (seat === header.host ? header.guest : header.host);

  for (const x of facts) {
    if (t.result !== "jeu") break;
    switch (x[0]) {
      case "s":
        owner.set(x[1], x[3]);
        t.inPlay.add(x[1]);
        if (x[1].startsWith("R")) {
          const r = t.rescues.find((q) => `R${q.n}` === x[1]);
          if (r) r.launched = true;
        }
        break;
      case "t":
        owner.set(x[1], x[3]);
        break;
      case "h": {
        const [, brick, time, by, rally] = x;
        const left = t.left.get(brick);
        if (left === undefined || left <= 0) break;
        t.left.set(brick, left - 1);
        t.score += POINTS.touche;
        if (left - 1 > 0) break;
        t.score += POINTS.casse;
        if (rally >= 2) {
          t.combos += 1;
          t.score += POINTS.casse * (Math.min(rally, MAX_COMBO) - 1);
        }
        const before = t.breaks[t.breaks.length - 1];
        if (before && before.by !== by && time - before.t <= DUO.duoComboWindow) {
          t.duoCombos += 1;
          t.score += POINTS.casse;
        }
        t.breaks.push({ brick, t: time, by });
        const room = roomOf.get(brick);
        if (room && !t.cleared.includes(room) && wall.bricks.every((b) => b.room !== room || (t.left.get(b.id) ?? 0) <= 0)) {
          t.cleared.push(room);
          t.score += POINTS.rangee;
        }
        if (t.wallDoneAt === null && [...t.left.values()].every((n) => n <= 0)) {
          // The wall is empty: its balls leave the field, as on the solo wall.
          t.wallDoneAt = time;
          t.inPlay.clear();
          for (const r of t.rescues) r.launched = true;
        }
        break;
      }
      case "l": {
        const [, ball, time, by] = x;
        if (!t.inPlay.has(ball) || (lastTouch.get(ball) ?? -Infinity) >= time - DUO.touchGrace) break;
        t.inPlay.delete(ball);
        t.lost.add(ball);
        if (t.inPlay.size > 0) {
          t.rescues.push({ n: t.rescues.length + 1, after: t.breaks.length + DUO.rescueAfter, from: other(owner.get(ball) ?? by), launched: false });
          break;
        }
        // The last ball fell: a life is gone, and with it the rescues still waiting.
        for (const r of t.rescues) r.launched = true;
        t.lifeLost += 1;
        t.lifeLostAt = time;
        t.lives = DUO.lives - t.lifeLost;
        if (t.lives <= 0) t.result = "perdu";
        break;
      }
      case "c": {
        const [, item, time, seat] = x;
        if (t.caught.has(item)) break;
        t.caught.set(item, { t: time, seat });
        t.score += item.startsWith("photo:") ? POINTS.souvenir : item.startsWith("power:") ? POINTS.bonus : 0;
        if (item.startsWith("power:") && POWERS[item.slice("power:".length)] === "fusee") t.nets += 1;
        break;
      }
      case "n":
        if (t.nets > 0) t.nets -= 1;
        break;
      case "b": {
        if (bossFrom === null || x[1] < bossFrom || t.bossHp <= 0) break;
        t.bossHp -= 1;
        t.score += POINTS.effaceur;
        if (t.bossHp === 0) {
          t.score += POINTS.vaincu;
          t.result = "gagne";
        }
        break;
      }
    }
  }
  return t;
}

/**
 * A post's own facts, trimmed to fit: touches only matter to cancel a loss, so an old touch goes, unless its
 * ball has a loss in the merged facts (then it is what keeps that save, and stays for good).
 */
export function trimFacts(own: readonly Fact[], merged: readonly Fact[], now: number): Fact[] {
  const fell = new Set(merged.filter((x) => x[0] === "l").map((x) => x[1]));
  return own.filter((x) => x[0] !== "t" || now - x[2] <= DUO.touchesKept || fell.has(x[1]));
}
