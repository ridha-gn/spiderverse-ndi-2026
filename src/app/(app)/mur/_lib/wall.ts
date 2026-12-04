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
const ROW_TOP = 64;
const BRICK_H = 34;
const GAP = 6;
const SIDE = 16;
export const PADDLE_Y = FIELD.h - 44;
const PADDLE_H = 14;
export const BALL_R = 8;
export const LIVES = 3;
export const WIDE_SECONDS = 15;
const MAX_BALLS = 6;
const FALL_SPEED = 170;
const PADDLE_SPEED = 720;

export const POINTS = { touche: 10, casse: 50, rangee: 200, bonus: 25 } as const;

export type MurBrick = Target & { id: string; room: string; kind: Kind; left: number; max: number };
export type Falling = Rect & { power: Power; from: string };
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
  /** Seconds of « Vue large » left. */
  wide: number;
  /** « Fusée réutilisable » caught: the next lost ball is sent back up. */
  net: boolean;
  phase: Phase;
  /** Ball speed in units per second; a little faster after each row. */
  speed: number;
  cleared: string[];
};

export type MurEvent =
  | { type: "touche"; id: string }
  | { type: "casse"; id: string }
  | { type: "rangee"; room: string }
  | { type: "bonus-tombe"; power: Power; from: string }
  | { type: "bonus"; power: Power; from: string }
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

export function createMur(specs: readonly BrickSpec[], rooms: readonly string[], options: { slow: boolean }): Mur {
  const rows = rooms.filter((room) => specs.some((s) => s.room === room));
  const cols = Math.max(...rows.map((room) => specs.filter((s) => s.room === room).length));
  const width = (FIELD.w - 2 * SIDE - (cols - 1) * GAP) / cols;
  const bricks: MurBrick[] = rows.flatMap((room, r) =>
    rowOrder(specs.filter((s) => s.room === room)).map((spec, c) => ({
      id: spec.id,
      room,
      kind: spec.kind,
      x: SIDE + c * (width + GAP),
      y: ROW_TOP + r * (BRICK_H + GAP),
      w: width,
      h: BRICK_H,
      alive: true,
      left: hitsFor(spec.kind),
      max: hitsFor(spec.kind),
    })),
  );
  const base = options.slow ? 150 : 120;
  const mur: Mur = {
    bricks,
    rows,
    balls: [],
    paddle: { x: (FIELD.w - base) / 2, y: PADDLE_Y, w: base, h: PADDLE_H, base },
    lives: LIVES,
    score: 0,
    falling: [],
    wide: 0,
    net: false,
    phase: "pret",
    speed: options.slow ? 270 : 380,
    cleared: [],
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

/** One frame: dt seconds (the page keeps it under 1/30 s). Returns what happened, in order. */
export function step(mur: Mur, dt: number, input: Input): MurEvent[] {
  const events: MurEvent[] = [];
  if (mur.phase === "perdu" || mur.phase === "gagne") return events;

  mur.wide = Math.max(0, mur.wide - dt);
  movePaddle(mur, dt, input);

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
      events.push({ type: "casse", id: brick.id });
      const power = POWERS[brick.id];
      if (power) {
        mur.falling.push({ x: brick.x + brick.w / 2 - 30, y: brick.y, w: 60, h: 20, power, from: brick.id });
        events.push({ type: "bonus-tombe", power, from: brick.id });
      }
      const row = mur.bricks.filter((b) => b.room === brick.room);
      if (row.every((b) => !b.alive)) {
        mur.cleared.push(brick.room);
        mur.score += POINTS.rangee;
        mur.speed = Math.min(mur.speed * 1.04, 520);
        events.push({ type: "rangee", room: brick.room });
      }
    });
    if (moved.paddle) events.push({ type: "raquette" });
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

  for (const item of mur.falling) item.y += FALL_SPEED * dt;
  const kept: Falling[] = [];
  for (const item of mur.falling) {
    if (touches(item, mur.paddle)) catchPower(mur, item.power, events, item.from);
    else if (item.y < FIELD.h) kept.push(item);
  }
  mur.falling = kept;

  if (mur.bricks.every((b) => !b.alive)) {
    mur.phase = "gagne";
    events.push({ type: "gagne" });
    return events;
  }

  if (mur.balls.length === 0) {
    mur.lives -= 1;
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
