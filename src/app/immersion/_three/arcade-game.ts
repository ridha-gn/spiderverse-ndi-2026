// « Le Mur de l'Oubli » as an arcade game on the museum screen of its room in the 3D visit
// (docs/MUSEUM_SPEC.md §14.1). The ball, the paddle, the bricks and the bonuses follow the very rules
// of the /mur page (src/app/(app)/mur/_lib/wall.ts, tested there); this file adds what only the 3D
// version has: the screens around a game (welcome, room card, countdown, room set free, results),
// one level per room with its display cases laid out in a pattern, and combos.
// No drawing and no three.js here, so the tests can play whole games.

import { FIELD, POINTS, createMur, launch, step, type BrickSpec, type Input, type Mur, type MurEvent } from "../../(app)/mur/_lib/wall";

/** What the screen shows: asleep, the welcome, a room's card, 3-2-1, the game, a room set free, the results. */
export type Screen = "veille" | "accueil" | "salle" | "compte" | "jeu" | "salle-finie" | "resultats";
export type Level = { room: string; name: string };

export type ArcadeEvent =
  | MurEvent
  /** A room's card comes up (`index` from 0). */
  | { type: "salle"; index: number; room: string }
  /** The countdown says 3, 2, 1 (n), then 0 when the ball leaves. */
  | { type: "compte"; n: number }
  /** A case broken while others still fall in the same rally: from the second one on. */
  | { type: "combo"; n: number; points: number; id: string }
  /** Every case of the room is open: on to the next room. */
  | { type: "salle-libre"; room: string };

export type Game = {
  screen: Screen;
  /** Seconds spent on the current screen. */
  clock: number;
  paused: boolean;
  levels: Level[];
  /** The room being played, from 0. */
  level: number;
  mur: Mur;
  slow: boolean;
  /** Cases broken since the ball last touched the paddle. */
  chain: number;
  bestChain: number;
  /** Cases opened in the whole game. */
  opened: number;
  total: number;
  /** The record before this game, so the results can say when it is beaten. */
  bestBefore: number;
};

export type ArcadeState = {
  screen: Screen;
  paused: boolean;
  score: number;
  lives: number;
  level: number;
  levels: number;
  /** Rooms set free in this game. */
  cleared: string[];
  combo: number;
  /** The ball rests on the paddle: a press launches it. */
  waiting: boolean;
};

/** How long the automatic screens last, in seconds. */
export const TIMES = { salle: 2.2, compte: 2.4, salleFinie: 2.8 } as const;
/** The highest combo multiplier. */
export const MAX_COMBO = 5;

const CASE = { w: 108, h: 74, gapX: 26, gapY: 18, top: 64, side: 24 } as const;

/**
 * The room's cases as a pattern on the field: two rows in the even rooms, a pyramid of three rows in the
 * odd ones; every row centred, cases narrower when a row is crowded. Changes the bricks in place.
 */
export function layout(bricks: Mur["bricks"], index: number): void {
  const n = bricks.length;
  const rows = index % 2 === 0 ? Math.min(2, n) : Math.min(3, n);
  // How many cases in each row, the fuller rows at the bottom for the pyramid.
  const counts = Array.from({ length: rows }, (_, r) => Math.floor(n / rows) + (r < n % rows ? 1 : 0));
  if (index % 2 === 1) counts.sort((a, b) => a - b);
  let next = 0;
  counts.forEach((count, r) => {
    const w = Math.min(CASE.w, (FIELD.w - 2 * CASE.side - (count - 1) * CASE.gapX) / count);
    const width = count * w + (count - 1) * CASE.gapX;
    const left = (FIELD.w - width) / 2;
    for (let c = 0; c < count; c += 1) {
      const brick = bricks[next];
      next += 1;
      brick.x = left + c * (w + CASE.gapX);
      brick.y = CASE.top + r * (CASE.h + CASE.gapY);
      brick.w = w;
      brick.h = CASE.h;
    }
  });
}

function buildLevel(specs: readonly BrickSpec[], levels: Level[], index: number, slow: boolean, carry?: Mur): Mur {
  const room = levels[index].room;
  const mur = createMur(
    specs.filter((s) => s.room === room),
    [room],
    { slow },
  );
  layout(mur.bricks, index);
  if (carry) {
    mur.score = carry.score;
    mur.lives = carry.lives;
  }
  // A little faster in each room.
  mur.speed = Math.min(mur.speed * (1 + 0.06 * index), 520);
  return mur;
}

export function createGame(specs: readonly BrickSpec[], levels: readonly Level[], slow = false): Game {
  const playable = levels.filter((l) => specs.some((s) => s.room === l.room));
  return {
    screen: "veille",
    clock: 0,
    paused: false,
    levels: playable,
    level: 0,
    mur: buildLevel(specs, playable, 0, slow),
    slow,
    chain: 0,
    bestChain: 0,
    opened: 0,
    total: specs.filter((s) => playable.some((l) => l.room === s.room)).length,
    bestBefore: 0,
  };
}

function show(game: Game, screen: Screen): void {
  game.screen = screen;
  game.clock = 0;
}

/** A new game from the first room (after the welcome, or « Rejouer »). */
export function begin(game: Game, specs: readonly BrickSpec[], best: number): ArcadeEvent[] {
  Object.assign(game, {
    level: 0,
    mur: buildLevel(specs, game.levels, 0, game.slow),
    chain: 0,
    bestChain: 0,
    opened: 0,
    bestBefore: best,
    paused: false,
  });
  show(game, "salle");
  return [{ type: "salle", index: 0, room: game.levels[0].room }];
}

/** The visitor takes the console: the screen wakes up on the welcome (a game left halfway waits, paused). */
export function wake(game: Game, slow: boolean): void {
  game.slow = slow;
  if (game.screen === "veille") show(game, "accueil");
}

/** The visitor walks away: a game in progress pauses, the welcome goes back to sleep. */
export function leave(game: Game): void {
  if (game.screen === "jeu" || game.screen === "compte") game.paused = true;
  else if (game.screen === "accueil") show(game, "veille");
}

/** Space, a click, a tap or « Lancer »: what it does depends on the screen. */
export function press(game: Game, specs: readonly BrickSpec[], best: number): ArcadeEvent[] {
  if (game.paused) {
    game.paused = false;
    return [];
  }
  switch (game.screen) {
    case "veille":
      show(game, "accueil");
      return [];
    case "accueil":
    case "resultats":
      return begin(game, specs, best);
    case "salle":
      show(game, "compte");
      return [{ type: "compte", n: 3 }];
    case "jeu":
      launch(game.mur);
      return [];
    case "salle-finie":
      return nextRoom(game, specs);
    default:
      return [];
  }
}

export function setPaused(game: Game, paused: boolean): void {
  if (!paused || game.screen === "jeu" || game.screen === "compte") game.paused = paused;
}

function nextRoom(game: Game, specs: readonly BrickSpec[]): ArcadeEvent[] {
  game.level += 1;
  game.mur = buildLevel(specs, game.levels, game.level, game.slow, game.mur);
  game.chain = 0;
  show(game, "salle");
  return [{ type: "salle", index: game.level, room: game.levels[game.level].room }];
}

/** Combos: every case broken in the same rally after the first one earns its points again, up to ×5. */
export function applyCombo(game: Game, events: readonly MurEvent[]): ArcadeEvent[] {
  const out: ArcadeEvent[] = [];
  for (const e of events) {
    out.push(e);
    if (e.type === "raquette" || e.type === "balle-perdue") game.chain = 0;
    if (e.type !== "casse") continue;
    game.opened += 1;
    game.chain += 1;
    game.bestChain = Math.max(game.bestChain, game.chain);
    if (game.chain >= 2) {
      const times = Math.min(game.chain, MAX_COMBO);
      game.mur.score += POINTS.casse * (times - 1);
      out.push({ type: "combo", n: game.chain, points: POINTS.casse * times, id: e.id });
    }
  }
  return out;
}

/** One frame: the automatic screens move on, the game is played. */
export function advanceGame(game: Game, dt: number, input: Input, specs: readonly BrickSpec[]): ArcadeEvent[] {
  if (game.paused || game.screen === "veille") return [];
  game.clock += dt;
  const out: ArcadeEvent[] = [];
  switch (game.screen) {
    case "salle":
      // The paddle can already be moved while the room's name shows.
      step(game.mur, dt, input);
      if (game.clock >= TIMES.salle) {
        show(game, "compte");
        out.push({ type: "compte", n: 3 });
      }
      break;
    case "compte": {
      const third = TIMES.compte / 3;
      const before = 3 - Math.floor((game.clock - dt) / third);
      step(game.mur, dt, input);
      if (game.clock >= TIMES.compte) {
        show(game, "jeu");
        launch(game.mur);
        out.push({ type: "compte", n: 0 });
      } else if (countdown(game) !== before) {
        out.push({ type: "compte", n: countdown(game) });
      }
      break;
    }
    case "jeu": {
      for (const e of applyCombo(game, step(game.mur, dt, input))) {
        if (e.type === "gagne") {
          // The wall of this room is down: the next room, or the end of the game after the last one.
          const room = game.levels[game.level].room;
          if (game.level + 1 < game.levels.length) {
            out.push({ type: "salle-libre", room });
            show(game, "salle-finie");
          } else {
            out.push({ type: "salle-libre", room }, e);
            show(game, "resultats");
          }
        } else {
          out.push(e);
          if (e.type === "perdu") show(game, "resultats");
        }
      }
      break;
    }
    case "salle-finie":
      if (game.clock >= TIMES.salleFinie) out.push(...nextRoom(game, specs));
      break;
    default:
      break;
  }
  return out;
}

/** The number the countdown shows now (3, 2, 1). */
export const countdown = (game: Game) => Math.max(1, 3 - Math.floor(game.clock / (TIMES.compte / 3)));

/** Rooms set free in this game: every room before the current one, and the current one once its wall is down. */
export function freed(game: Game): string[] {
  const done = game.levels.slice(0, game.level).map((l) => l.room);
  if (game.mur.cleared.length > 0) done.push(game.levels[game.level].room);
  return done;
}

export function arcadeState(game: Game): ArcadeState {
  return {
    screen: game.screen,
    paused: game.paused,
    score: game.mur.score,
    lives: game.mur.lives,
    level: game.level,
    levels: game.levels.length,
    cleared: freed(game),
    combo: game.chain,
    waiting: game.screen === "jeu" && game.mur.phase === "pret",
  };
}
