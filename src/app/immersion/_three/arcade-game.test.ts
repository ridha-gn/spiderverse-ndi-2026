import { describe, expect, it } from "vitest";
import { FIELD, LIVES, POINTS, type BrickSpec, type MurEvent } from "../../(app)/mur/_lib/wall";
import { MAX_COMBO, TIMES, advanceGame, applyCombo, arcadeState, createGame, layout, leave, press, setPaused, wake, type ArcadeEvent, type Game } from "./arcade-game";

const ROOMS = ["espace", "sante", "climat"];
const LEVELS = ROOMS.map((room, i) => ({ room, name: `Salle ${i + 1}` }));
/** Seven exhibits per room, two of them souvenirs, as in the museum. */
const SPECS: BrickSpec[] = ROOMS.flatMap((room) =>
  Array.from({ length: 7 }, (_, i) => ({ id: `${room}-${i}`, room, kind: i === 2 || i === 5 ? ("futur" as const) : ("reel" as const), year: 2008 + i * 4 })),
);
const still = { move: 0, aim: null };

/** Lets the game run for `seconds`, in frames of 1/60 s, and returns everything that happened. */
function run(game: Game, seconds: number): ArcadeEvent[] {
  const out: ArcadeEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) out.push(...advanceGame(game, 1 / 60, still, SPECS));
  return out;
}
/** From the welcome to a ball in play in the current room. */
function toPlay(game: Game) {
  run(game, TIMES.salle + TIMES.compte + 0.1);
  expect(game.screen).toBe("jeu");
}
/** Opens every case of the room at once: the next frame sees the wall down. */
function clearRoom(game: Game): ArcadeEvent[] {
  for (const b of game.mur.bricks) b.alive = false;
  game.mur.cleared.push(game.levels[game.level].room);
  return run(game, 1 / 60);
}

describe("Le Mur de l’Oubli on the museum screen: one game", () => {
  it("sleeps, wakes on the welcome, shows the room, counts down, then launches the ball", () => {
    const game = createGame(SPECS, LEVELS);
    expect(game.screen).toBe("veille");
    expect(run(game, 1)).toEqual([]); // nothing moves while the screen sleeps
    wake(game, false);
    expect(game.screen).toBe("accueil");
    run(game, 5);
    expect(game.screen).toBe("accueil"); // the welcome waits for the player
    expect(press(game, SPECS, 0)).toEqual([{ type: "salle", index: 0, room: "espace" }]);
    expect(game.screen).toBe("salle");
    const events = run(game, TIMES.salle + TIMES.compte + 0.1);
    expect(events.filter((e) => e.type === "compte").map((e) => (e as { n: number }).n)).toEqual([3, 2, 1, 0]);
    expect(game.screen).toBe("jeu");
    expect(game.mur.phase).toBe("jeu");
  });

  it("lays each room's cases out as a pattern inside the field, none overlapping", () => {
    for (const index of [0, 1, 2, 3]) {
      const game = createGame(SPECS, LEVELS);
      const bricks = game.mur.bricks.map((b) => ({ ...b }));
      layout(bricks, index);
      const rows = new Set(bricks.map((b) => b.y));
      expect(rows.size).toBe(index % 2 === 0 ? 2 : 3);
      for (const b of bricks) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(FIELD.w);
        expect(b.y + b.h).toBeLessThan(FIELD.h * 0.55); // the lower half stays free for the ball
        for (const o of bricks) {
          if (o === b) continue;
          const apart = o.x >= b.x + b.w || b.x >= o.x + o.w || o.y >= b.y + b.h || b.y >= o.y + o.h;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it("plays one room after the other, keeping the score and the balls, a little faster each time", () => {
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    expect(game.mur.bricks.every((b) => b.room === "espace")).toBe(true);
    const speed = game.mur.speed;
    game.mur.score = 1234;
    game.mur.lives = 2;
    expect(clearRoom(game)).toContainEqual({ type: "salle-libre", room: "espace" });
    expect(game.screen).toBe("salle-finie");
    const next = run(game, TIMES.salleFinie + 0.05);
    expect(next).toContainEqual({ type: "salle", index: 1, room: "sante" });
    expect(game.level).toBe(1);
    expect(game.mur.bricks.every((b) => b.room === "sante" && b.alive)).toBe(true);
    expect(game.mur.score).toBe(1234);
    expect(game.mur.lives).toBe(2);
    expect(game.mur.speed).toBeGreaterThan(speed);
    expect(arcadeState(game).cleared).toEqual(["espace"]);
  });

  it("ends on the results after the last room, and only then says the game is won", () => {
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    press(game, SPECS, 0);
    for (let level = 0; level < LEVELS.length; level += 1) {
      toPlay(game);
      const events = clearRoom(game);
      const won = events.some((e) => e.type === "gagne");
      expect(won).toBe(level === LEVELS.length - 1);
      if (!won) press(game, SPECS, 0); // « Continuer »: no need to wait
    }
    expect(game.screen).toBe("resultats");
    expect(arcadeState(game).cleared).toEqual(ROOMS);
  });

  it("ends on the results when the last ball is lost, and « Rejouer » starts again from the first room", () => {
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    game.mur.lives = 1;
    game.mur.balls = [];
    expect(run(game, 1 / 60)).toContainEqual({ type: "perdu" });
    expect(game.screen).toBe("resultats");
    press(game, SPECS, 500);
    expect(game.screen).toBe("salle");
    expect(game.level).toBe(0);
    expect(game.mur.score).toBe(0);
    expect(game.mur.lives).toBe(LIVES);
    expect(game.bestBefore).toBe(500);
  });

  it("counts combos: every case after the first in one rally earns its points again, up to ×5", () => {
    const game = createGame(SPECS, LEVELS);
    const breaks = (n: number): MurEvent[] => Array.from({ length: n }, (_, i) => ({ type: "casse", id: `espace-${i}` }));
    const out = applyCombo(game, breaks(7));
    const combos = out.filter((e) => e.type === "combo");
    expect(combos.map((e) => (e as { n: number }).n)).toEqual([2, 3, 4, 5, 6, 7]);
    // Extra points: ×2 → +50, ×3 → +100, ×4 → +150, then ×5 → +200 three times.
    expect(game.mur.score).toBe(POINTS.casse * (1 + 2 + 3 + 4 * (7 - MAX_COMBO + 1)));
    expect(game.opened).toBe(7);
    expect(game.bestChain).toBe(7);
    applyCombo(game, [{ type: "raquette" }, ...breaks(1)]);
    expect(game.chain).toBe(1); // the paddle starts a new rally
  });

  it("pauses during play only, and a visitor who walks away finds the game waiting", () => {
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    setPaused(game, true);
    expect(game.paused).toBe(false); // nothing to pause on the welcome
    leave(game);
    expect(game.screen).toBe("veille");
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    leave(game);
    expect(game.paused).toBe(true);
    const ball = { ...game.mur.balls[0] };
    run(game, 1);
    expect(game.mur.balls[0]).toEqual(ball);
    press(game, SPECS, 0); // a press resumes
    expect(game.paused).toBe(false);
    expect(game.screen).toBe("jeu");
  });
});
