// The rules of « Le Mur de l'Oubli » (docs/CASSE_SITE_SPEC.md): the museum's exhibits as a wall of
// bricks, one row per room. The page calls step() on every frame and reacts to the events it returns
// (sounds, messages, saving souvenirs). No drawing and no DOM here, so the tests can play whole games.

import { advance, touches, type Ball, type Rect, type Target } from "./physics";

export type Kind = "reel" | "futur";
export type BrickSpec = { id: string; room: string; kind: Kind; year: number };
export type Power = "large" | "ciseaux" | "fusee";

/** The three bonuses are real successes of the museum, hidden in their own brick. */
export const POWERS: Readonly<Record<string, Power>> = {
  "espace-05": "large", // the Webb telescope: « Vue large », a wider paddle
  "sante-01": "ciseaux", // CRISPR, the genetic scissors: « Les ciseaux », the ball splits
  "espace-03": "fusee", // the first orbital rocket to land again: « Fusée réutilisable », one ball sent back up
};

/** The bonuses as the player reads them: on the /mur page and on the wall of the 3D visit. */
export const POWER_TEXT: Record<Power, { name: string; label: string; effect: string }> = {
  large: { name: "Vue large", label: "Webb", effect: "la raquette s’élargit pendant 15 secondes" },
  ciseaux: { name: "Les ciseaux", label: "CRISPR", effect: "chaque balle se coupe en deux" },
  fusee: { name: "Fusée réutilisable", label: "Fusée", effect: "la prochaine balle perdue revient en jeu, une fois" },
};

export const FIELD = { w: 800, h: 600 } as const;
const TOP = 0;
const GAP = 6;
/** The left margin is wider: the scale of years is written there. */
const SIDE = { left: 44, right: 16 } as const;
export const PADDLE_Y = FIELD.h - 44;
const PADDLE_H = 14;
export const BALL_R = 8;
export const LIVES = 3;
export const WIDE_SECONDS = 15;
const MAX_BALLS = 6;
const FALL_SPEED = 170;
const PADDLE_SPEED = 720;

export const POINTS = { touche: 10, casse: 50, rangee: 200, bonus: 25, souvenir: 100 } as const;
/** The highest combo multiplier. */
export const MAX_COMBO = 5;

export type MurBrick = Target & { id: string; room: string; kind: Kind; year: number; left: number; max: number; fog?: boolean };

/**
 * The wall of years: 2046 at `top`, 2006 at `bottom` (field units), every brick at the height of its year.
 * The band above 2046 is left free for L'Effaceur; `brick` is a brick's height on the /mur page.
 */
export const TIME = { top: 96, bottom: 440, brick: 22, gap: 3 } as const;
const SPAN = { from: 2006, to: 2046 } as const;

/** The height of a year on the wall (not clamped: 2026.5 is the line between the real and the imagined). */
export const yearY = (year: number): number => TIME.bottom - ((year - SPAN.from) / (SPAN.to - SPAN.from)) * (TIME.bottom - TIME.top);

/**
 * Lays bricks on the wall of years, in place: each brick centred on its year's height, in the column of
 * `keyOf(brick)`. Bricks of a column that would overlap go side by side in lanes (the first lane with room
 * above its last brick, else a new one); the column is split into as many equal lanes as it needs, no wider
 * than `maxLaneW`, centred.
 */
export function placeOnTimeline(
  bricks: MurBrick[],
  columns: readonly { key: string; x: number; w: number }[],
  keyOf: (b: MurBrick) => string,
  size: { h: number; maxLaneW?: number },
): void {
  const LANE_GAP = 4;
  for (const column of columns) {
    const mine = bricks.filter((b) => keyOf(b) === column.key).sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
    // The top of the last brick in each lane, and each brick's lane.
    const lanes: number[] = [];
    const laneOf = new Map<MurBrick, number>();
    for (const b of mine) {
      const y = yearY(b.year) - size.h / 2;
      let lane = lanes.findIndex((lastTop) => lastTop >= y + size.h + TIME.gap);
      if (lane < 0) {
        lane = lanes.length;
        lanes.push(y);
      } else lanes[lane] = y;
      laneOf.set(b, lane);
      b.y = y;
      b.h = size.h;
    }
    const n = Math.max(1, lanes.length);
    const w = Math.min(size.maxLaneW ?? Infinity, (column.w - (n - 1) * LANE_GAP) / n);
    const left = column.x + (column.w - (n * w + (n - 1) * LANE_GAP)) / 2;
    for (const b of mine) {
      b.x = left + (laneOf.get(b) ?? 0) * (w + LANE_GAP);
      b.w = w;
    }
  }
}
export type Falling = Rect & { power: Power; from: string };

/** A broken brick's photo, falling: its size, its speed, how far and how fast it sways (field units, seconds). */
export const MEMORY = { size: 56, fall: 110, sway: 18, rate: 2.2 } as const;
/** `x0`: where it would be without swaying; `age`: seconds since it began to fall; `seed`: its own sway (0–1). */
export type Memory = Rect & { id: string; x0: number; age: number; seed: number };
/** The wall's acts: its bricks, then the wall empty while the last photos fall, then L'Effaceur. */
export type Stage = "mur" | "vide" | "effaceur";
export type Phase = "pret" | "jeu" | "perdu" | "gagne";

export type Mur = {
  bricks: MurBrick[];
  /** Room slugs, top row first. */
  rows: string[];
  balls: Ball[];
  paddle: Rect & { base: number };
  lives: number;
  score: number;
  falling: Falling[];
  /** The photos of broken bricks, falling for the paddle to catch. */
  memories: Memory[];
  stage: Stage;
  /** Whether L'Effaceur comes once the wall is empty (else the game is won then). */
  finale: boolean;
  /** Seconds of « Vue large » left. */
  wide: number;
  /** « Fusée réutilisable » caught: the next lost ball is sent back up. */
  net: boolean;
  phase: Phase;
  /** Ball speed in units per second; a little faster after each row. */
  speed: number;
  cleared: string[];
  /** Bricks broken since a ball last touched the paddle (a rally), and the longest rally of the game. */
  chain: number;
  bestChain: number;
  /** Bricks broken in the game: the next note of the lullaby to play. */
  notes: number;
};

export type MurEvent =
  | { type: "touche"; id: string }
  /** `note`: how many bricks were broken before this one in the game (the lullaby's next note). */
  | { type: "casse"; id: string; note: number }
  /** A brick broken while others fall in the same rally, from the second one on: its points again, up to ×5. */
  | { type: "combo"; n: number; points: number; id: string }
  | { type: "rangee"; room: string }
  | { type: "bonus-tombe"; power: Power; from: string }
  | { type: "bonus"; power: Power; from: string }
  /** A photo caught by the paddle (a bonus capsule counts too): it goes in the album. */
  | { type: "souvenir"; id: string }
  /** A photo nobody caught: it fell below the wall. */
  | { type: "oublie"; id: string }
  | { type: "filet" }
  | { type: "raquette" }
  | { type: "bord" }
  | { type: "balle-perdue"; lives: number }
  | { type: "perdu" }
  | { type: "gagne" };

export type Input = {
  /** Keyboard: -1 left, 0, 1 right. */
  move: number;
  /** Pointer or finger: where the paddle's centre should be, in field units, or null. */
  aim: number | null;
};

/** Hits a brick takes: an imagined souvenir is buried deeper than a real fact. */
export const hitsFor = (kind: Kind) => (kind === "futur" ? 3 : 2);

/** A row: real facts by year, the two souvenirs set among them (r f r r r f r), so the wall is mixed. */
export function rowOrder<T extends { kind: Kind; year: number }>(row: readonly T[]): T[] {
  const real = row.filter((b) => b.kind === "reel").sort((a, b) => a.year - b.year);
  const futur = row.filter((b) => b.kind === "futur").sort((a, b) => a.year - b.year);
  const out = [...real];
  futur.forEach((f, i) => out.splice(i === 0 ? Math.min(1, out.length) : Math.max(out.length - 1, 0), 0, f));
  return out;
}

export function createMur(specs: readonly BrickSpec[], rooms: readonly string[], options: { slow: boolean; effaceur?: boolean }): Mur {
  const rows = rooms.filter((room) => specs.some((s) => s.room === room));
  const bricks: MurBrick[] = rows.flatMap((room) =>
    rowOrder(specs.filter((s) => s.room === room)).map((spec) => ({
      id: spec.id,
      room,
      kind: spec.kind,
      year: spec.year,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      alive: true,
      left: hitsFor(spec.kind),
      max: hitsFor(spec.kind),
    })),
  );
  // One column per room, side by side across the wall.
  const width = (FIELD.w - SIDE.left - SIDE.right - (rows.length - 1) * GAP) / Math.max(1, rows.length);
  const columns = rows.map((room, i) => ({ key: room, x: SIDE.left + i * (width + GAP), w: width }));
  placeOnTimeline(bricks, columns, (b) => b.room, { h: TIME.brick });
  const base = options.slow ? 150 : 120;
  const mur: Mur = {
    bricks,
    rows,
    balls: [],
    paddle: { x: (FIELD.w - base) / 2, y: PADDLE_Y, w: base, h: PADDLE_H, base },
    lives: LIVES,
    score: 0,
    falling: [],
    memories: [],
    stage: "mur",
    finale: options.effaceur === true,
    wide: 0,
    net: false,
    phase: "pret",
    speed: options.slow ? 270 : 380,
    cleared: [],
    chain: 0,
    bestChain: 0,
    notes: 0,
  };
  mur.balls = [restingBall(mur)];
  return mur;
}

/** A ball waiting on the paddle for the player to launch it. */
function restingBall(mur: Mur): Ball {
  return { x: mur.paddle.x + mur.paddle.w / 2, y: mur.paddle.y - BALL_R, vx: 0, vy: 0, r: BALL_R };
}

/** Space, a tap or a click: the waiting ball leaves, slightly to the right. */
export function launch(mur: Mur): void {
  if (mur.phase !== "pret") return;
  const angle = (20 * Math.PI) / 180;
  for (const ball of mur.balls) {
    ball.vx = mur.speed * Math.sin(angle);
    ball.vy = -mur.speed * Math.cos(angle);
  }
  mur.phase = "jeu";
}

function movePaddle(mur: Mur, dt: number, input: Input): void {
  const target = mur.wide > 0 ? Math.round(mur.paddle.base * 1.6) : mur.paddle.base;
  const centre = mur.paddle.x + mur.paddle.w / 2;
  mur.paddle.w = target;
  let x = input.aim !== null ? input.aim : centre + input.move * PADDLE_SPEED * dt;
  x = Math.min(FIELD.w - target / 2, Math.max(target / 2, x));
  mur.paddle.x = x - target / 2;
}

function catchPower(mur: Mur, power: Power, events: MurEvent[], from: string): void {
  mur.score += POINTS.bonus;
  events.push({ type: "bonus", power, from });
  if (power === "large") mur.wide = WIDE_SECONDS;
  if (power === "fusee") mur.net = true;
  if (power === "ciseaux") {
    const copies = mur.balls.slice(0, Math.max(0, MAX_BALLS - mur.balls.length)).map((b) => ({
      ...b,
      vx: Math.abs(b.vx) < 1 ? mur.speed * 0.5 : -b.vx,
      vy: b.vy === 0 ? -mur.speed * 0.85 : b.vy,
    }));
    mur.balls.push(...copies);
  }
}

/** A fixed sway for each photo, from its id (no randomness: the same photo always sways the same way). */
function swayOf(id: string): number {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Bonuses and photos fall; the paddle catches them, or they are lost below the wall. */
function fall(mur: Mur, dt: number, events: MurEvent[]): void {
  for (const item of mur.falling) item.y += FALL_SPEED * dt;
  const kept: Falling[] = [];
  for (const item of mur.falling) {
    if (touches(item, mur.paddle)) {
      catchPower(mur, item.power, events, item.from);
      events.push({ type: "souvenir", id: item.from });
    } else if (item.y < FIELD.h) kept.push(item);
  }
  mur.falling = kept;

  const memories: Memory[] = [];
  for (const memory of mur.memories) {
    memory.age += dt;
    memory.y += MEMORY.fall * dt;
    const sway = Math.sin(memory.age * MEMORY.rate + memory.seed * 2 * Math.PI) * MEMORY.sway;
    memory.x = Math.min(FIELD.w - memory.w, Math.max(0, memory.x0 + sway));
    if (touches(memory, mur.paddle)) {
      mur.score += POINTS.souvenir;
      events.push({ type: "souvenir", id: memory.id });
    } else if (memory.y > FIELD.h) events.push({ type: "oublie", id: memory.id });
    else memories.push(memory);
  }
  mur.memories = memories;
}

/** One frame: dt seconds (the page keeps it under 1/30 s). Returns what happened, in order. */
export function step(mur: Mur, dt: number, input: Input): MurEvent[] {
  const events: MurEvent[] = [];
  if (mur.phase === "perdu" || mur.phase === "gagne") return events;

  mur.wide = Math.max(0, mur.wide - dt);
  movePaddle(mur, dt, input);
  fall(mur, dt, events);

  if (mur.phase === "pret") {
    for (const ball of mur.balls) {
      ball.x = mur.paddle.x + mur.paddle.w / 2;
      ball.y = mur.paddle.y - ball.r;
    }
    return events;
  }

  const world = { w: FIELD.w, h: FIELD.h, top: TOP, paddle: mur.paddle, targets: mur.bricks };
  const survivors: Ball[] = [];
  for (const ball of mur.balls) {
    const moved = advance(ball, dt, world, (i) => {
      const brick = mur.bricks[i];
      brick.left -= 1;
      mur.score += POINTS.touche;
      events.push({ type: "touche", id: brick.id });
      if (brick.left > 0) return;
      brick.alive = false;
      mur.score += POINTS.casse;
      events.push({ type: "casse", id: brick.id, note: mur.notes });
      mur.notes += 1;
      mur.chain += 1;
      mur.bestChain = Math.max(mur.bestChain, mur.chain);
      if (mur.chain >= 2) {
        const times = Math.min(mur.chain, MAX_COMBO);
        mur.score += POINTS.casse * (times - 1);
        events.push({ type: "combo", n: mur.chain, points: POINTS.casse * times, id: brick.id });
      }
      const power = POWERS[brick.id];
      if (power) {
        mur.falling.push({ x: brick.x + brick.w / 2 - 30, y: brick.y, w: 60, h: 20, power, from: brick.id });
        events.push({ type: "bonus-tombe", power, from: brick.id });
      } else if (!brick.fog) {
        // The exhibit's photo comes out of the wall and falls, for the paddle to catch.
        const x0 = brick.x + brick.w / 2 - MEMORY.size / 2;
        const y = brick.y + brick.h / 2 - MEMORY.size / 2;
        mur.memories.push({ id: brick.id, x: x0, y, w: MEMORY.size, h: MEMORY.size, x0, age: 0, seed: swayOf(brick.id) });
      }
      const row = mur.bricks.filter((b) => b.room === brick.room);
      if (row.every((b) => !b.alive)) {
        mur.cleared.push(brick.room);
        mur.score += POINTS.rangee;
        mur.speed = Math.min(mur.speed * 1.04, 520);
        events.push({ type: "rangee", room: brick.room });
      }
    });
    if (moved.paddle) {
      events.push({ type: "raquette" });
      mur.chain = 0;
    }
    if (moved.wall) events.push({ type: "bord" });
    if (!moved.lost) {
      survivors.push(ball);
    } else if (mur.net) {
      // « Fusée réutilisable »: like the rocket, the ball comes back to be used again, once.
      mur.net = false;
      ball.y = mur.paddle.y - 60;
      ball.vy = -Math.abs(ball.vy || mur.speed);
      survivors.push(ball);
      events.push({ type: "filet" });
    }
  }
  mur.balls = survivors;

  // The wall is empty: no more balls, the last photos fall, then the finale or the win.
  if (mur.stage === "mur" && mur.bricks.every((b) => !b.alive || b.fog)) {
    mur.stage = "vide";
    mur.balls = [];
  }
  if (mur.stage === "vide") {
    if (mur.memories.length === 0 && mur.falling.length === 0) {
      mur.phase = "gagne";
      events.push({ type: "gagne" });
    }
    return events;
  }

  if (mur.balls.length === 0) {
    mur.lives -= 1;
    mur.chain = 0;
    mur.falling = [];
    mur.wide = 0;
    if (mur.lives <= 0) {
      mur.phase = "perdu";
      events.push({ type: "balle-perdue", lives: 0 }, { type: "perdu" });
    } else {
      mur.phase = "pret";
      mur.balls = [restingBall(mur)];
      events.push({ type: "balle-perdue", lives: mur.lives });
    }
  }
  return events;
}

/**
 * Whether a ball is about to reach the last brick of a room: the room has one brick left and a ball within
 * `reach` of its centre is heading towards it (the views slow time down for it).
 */
export function lastBrickNear(mur: Mur, reach = 90): boolean {
  if (mur.phase !== "jeu") return false;
  for (const room of mur.rows) {
    const left = mur.bricks.filter((b) => b.room === room && b.alive && !b.fog);
    if (left.length !== 1) continue;
    const cx = left[0].x + left[0].w / 2;
    const cy = left[0].y + left[0].h / 2;
    const near = mur.balls.some((ball) => {
      const dx = cx - ball.x;
      const dy = cy - ball.y;
      return Math.hypot(dx, dy) <= reach && ball.vx * dx + ball.vy * dy > 0;
    });
    if (near) return true;
  }
  return false;
}

/** How many bricks of a row are broken, out of how many. */
export function rowProgress(mur: Mur, room: string): { broken: number; total: number } {
  const row = mur.bricks.filter((b) => b.room === room);
  return { broken: row.filter((b) => !b.alive).length, total: row.length };
}

/**
 * A souvenir's title as the wall gives it back: the more bricks broken in its row, the more letters
 * show. Which letters come first is fixed for each title (no randomness), so it reads the same each time.
 */
export function fadeTitle(title: string, shown: number): string {
  const chars = [...title];
  return chars
    .map((ch, i) => {
      if (ch === " " || shown >= 1) return ch;
      // A fixed pseudo-random rank per letter, from its position and the title's length.
      const rank = (((i + 1) * 2654435761 + chars.length * 40503) >>> 0) % 1000;
      return rank < shown * 1000 ? ch : "░";
    })
    .join("");
}
