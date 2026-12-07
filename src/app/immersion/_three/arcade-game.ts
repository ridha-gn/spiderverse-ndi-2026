// « Le Mur de l'Oubli » as an arcade game on the museum screen of its room in the 3D visit
// (docs/MUSEUM_SPEC.md §14.1). The ball, the paddle, the bricks and the bonuses follow the very rules
// of the /mur page (src/app/(app)/mur/_lib/wall.ts, tested there); this file adds what only the 3D
// version has: the screens around a game (welcome, room card, countdown, room set free, results),
// one level per room with its display cases on the room's own wall of years, and a last level against
// L'Effaceur.
// No drawing and no three.js here, so the tests can play whole games.

import {
  FIELD,
  MAX_COMBO,
  createMur,
  launch,
  placeOnTimeline,
  startEffaceur,
  step,
  type BrickSpec,
  type Input,
  type Mur,
  type MurEvent,
} from "../../(app)/mur/_lib/wall";
import type { DuoEvent, DuoRole, DuoScreen } from "../_lib/duo/duo-match";

export { MAX_COMBO };

/** What the screen shows: asleep, the welcome, a room's card, 3-2-1, the game, a room set free, the results. */
export type Screen = "veille" | "accueil" | "salle" | "compte" | "jeu" | "salle-finie" | "resultats";
/** A room to play; the last level is the fight with L'Effaceur (`boss`). */
export type Level = { room: string; name: string; boss?: boolean };
/** The finale, played after the last room. */
export const BOSS_LEVEL: Level = { room: "effaceur", name: "L’Effaceur", boss: true };

export type ArcadeEvent =
  | MurEvent
  /** A room's card comes up (`index` from 0). */
  | { type: "salle"; index: number; room: string }
  /** The countdown says 3, 2, 1 (n), then 0 when the ball leaves. */
  | { type: "compte"; n: number }
  /** Every case of the room is open: on to the next room. */
  | { type: "salle-libre"; room: string }
  /** Something happened in « Le Mur à deux ». */
  | { type: "duo"; event: DuoEvent };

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
  /** Reduced motion: the photos fall straight down. */
  still: boolean;
  /** Cases opened, and photos caught, in the whole game. */
  opened: number;
  caught: number;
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
  /** Photos in the visitor's album (the screen's owner fills it in from the wall's settings). */
  album: number;
  /** L'Effaceur's strength during the finale. */
  boss: { hp: number; max: number } | null;
  /** « Le Mur à deux » on the screen (null: the solo game). */
  duo: { screen: DuoScreen; role: DuoRole; partner: string; players: string[]; quiet: boolean; gone: boolean; pausedBy: string | null; droppedMe: boolean } | null;
};

/** How long the automatic screens last, in seconds. */
export const TIMES = { salle: 2.2, compte: 2.4, salleFinie: 2.8 } as const;
/** A case on the screen's wall of years: its height, its widest, and the field's margins. */
const CASE = { h: 60, w: 108, side: 24 } as const;

function buildLevel(specs: readonly BrickSpec[], levels: Level[], index: number, look: { slow: boolean; still: boolean }, carry?: Mur): Mur {
  const level = levels[index];
  // The finale stands on the last room's wall, all its cases already open.
  const room = level.boss ? levels[index - 1].room : level.room;
  const mur = createMur(
    specs.filter((s) => s.room === room),
    [room],
    { slow: look.slow, still: look.still, effaceur: level.boss === true },
  );
  // The room's own wall of years, across the whole field.
  placeOnTimeline(mur.bricks, [{ key: room, x: CASE.side, w: FIELD.w - 2 * CASE.side }], (b) => b.room, { h: CASE.h, maxLaneW: CASE.w });
  if (carry) {
    mur.score = carry.score;
    mur.lives = carry.lives;
    mur.notes = carry.notes;
    mur.bestChain = carry.bestChain;
  }
  if (level.boss) {
    for (const b of mur.bricks) b.alive = false;
    mur.cleared.push(room);
  }
  // A little faster in each room.
  mur.speed = Math.min(mur.speed * (1 + 0.06 * index), 520);
  return mur;
}

export function createGame(specs: readonly BrickSpec[], levels: readonly Level[], slow = false, still = false): Game {
  const rooms = levels.filter((l) => !l.boss && specs.some((s) => s.room === l.room));
  const playable = rooms.length > 0 ? [...rooms, BOSS_LEVEL] : rooms;
  return {
    screen: "veille",
    clock: 0,
    paused: false,
    levels: playable,
    level: 0,
    mur: buildLevel(specs, playable, 0, { slow, still }),
    slow,
    still,
    opened: 0,
    caught: 0,
    total: specs.filter((s) => rooms.some((l) => l.room === s.room)).length,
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
    mur: buildLevel(specs, game.levels, 0, game),
    opened: 0,
    caught: 0,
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
  game.mur = buildLevel(specs, game.levels, game.level, game, game.mur);
  show(game, "salle");
  const card: ArcadeEvent[] = [{ type: "salle", index: game.level, room: game.levels[game.level].room }];
  if (game.levels[game.level].boss) card.push(...startEffaceur(game.mur));
  return card;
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
      for (const e of step(game.mur, dt, input)) {
        if (e.type === "casse") game.opened += 1;
        if (e.type === "souvenir") game.caught += 1;
        if (e.type === "gagne" && game.levels[game.level].boss) {
          // L'Effaceur is beaten: the game is won.
          out.push(e);
          show(game, "resultats");
        } else if (e.type === "gagne") {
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
  const done = game.levels
    .slice(0, game.level)
    .filter((l) => !l.boss)
    .map((l) => l.room);
  if (game.mur.cleared.length > 0 && !game.levels[game.level].boss) done.push(game.levels[game.level].room);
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
    combo: game.mur.chain,
    waiting: game.screen === "jeu" && game.mur.phase === "pret",
    album: 0,
    boss: game.mur.stage === "effaceur" && game.mur.effaceur ? { hp: game.mur.effaceur.hp, max: game.mur.effaceur.max } : null,
    duo: null,
  };
}
