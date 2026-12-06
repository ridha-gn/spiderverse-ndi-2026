import { describe, expect, it } from "vitest";
import { FIELD, LIVES, yearY, type BrickSpec } from "../../(app)/mur/_lib/wall";
import { MAX_COMBO, TIMES, advanceGame, arcadeState, createGame, leave, press, setPaused, wake, type ArcadeEvent, type Game } from "./arcade-game";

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
  // The room ends once its last photos are caught or gone.
  game.mur.memories = [];
  game.mur.falling = [];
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

  it("lays each room's cases on its own wall of years: each at its year, none overlapping, no wider than a case", () => {
    const game = createGame(SPECS, LEVELS);
    const bricks = game.mur.bricks;
    for (const b of bricks) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(FIELD.w);
      expect(b.w).toBeLessThanOrEqual(108);
      expect(Math.abs(b.y + b.h / 2 - yearY(b.year))).toBeLessThan(0.01);
      for (const o of bricks) {
        if (o === b) continue;
        const apart = o.x >= b.x + b.w || b.x >= o.x + o.w || o.y >= b.y + b.h || b.y >= o.y + o.h;
        expect(apart).toBe(true);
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

  it("ends with L’Effaceur after the last room, and only beating it wins the game", () => {
    const game = createGame(SPECS, LEVELS);
    expect(game.levels).toHaveLength(LEVELS.length + 1);
    expect(game.levels[LEVELS.length]).toEqual({ room: "effaceur", name: "L’Effaceur", boss: true });
    wake(game, false);
    press(game, SPECS, 0);
    let card: ArcadeEvent[] = [];
    for (let level = 0; level < LEVELS.length; level += 1) {
      toPlay(game);
      if (level === LEVELS.length - 1) {
        game.mur.score = 999;
        game.mur.notes = 7;
      }
      const events = clearRoom(game);
      expect(events).toContainEqual({ type: "salle-libre", room: ROOMS[level] });
      expect(events.some((e) => e.type === "gagne")).toBe(false);
      card = press(game, SPECS, 0); // « Continuer »: no need to wait
    }
    // The finale's card: L'Effaceur is there, the score and the tune carried on.
    expect(card).toContainEqual({ type: "salle", index: LEVELS.length, room: "effaceur" });
    expect(card).toContainEqual({ type: "effaceur-arrive" });
    expect(game.screen).toBe("salle");
    expect(game.mur.stage).toBe("effaceur");
    expect(game.mur.score).toBe(999);
    expect(game.mur.notes).toBe(7);
    expect(arcadeState(game).boss).toEqual({ hp: game.mur.effaceur!.max, max: game.mur.effaceur!.max });
    expect(arcadeState(game).cleared).toEqual(ROOMS);

    toPlay(game);
    const boss = game.mur.effaceur!;
    boss.hp = 1;
    game.mur.balls = [{ x: boss.x + boss.w / 2, y: boss.y + boss.h + 9, vx: 0, vy: -game.mur.speed, r: 8 }];
    const end = run(game, 1 / 60);
    expect(end).toContainEqual({ type: "effaceur-vaincu" });
    expect(end).toContainEqual({ type: "gagne" });
    expect(game.screen).toBe("resultats");
    expect(game.mur.phase).toBe("gagne");
    expect(arcadeState(game).cleared).toEqual(ROOMS);
  });

  it("counts the photos caught in the game", () => {
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    expect(game.caught).toBe(0);
    const p = game.mur.paddle;
    game.mur.memories = [{ id: "espace-1", x: p.x, y: p.y - 20, w: 56, h: 56, x0: p.x, age: 0, seed: 0 }];
    expect(run(game, 1 / 60)).toContainEqual({ type: "souvenir", id: "espace-1" });
    expect(game.caught).toBe(1);
    expect(arcadeState(game).boss).toBeNull();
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

  it("keeps the wall's combos, best combo and tune from room to room", () => {
    expect(MAX_COMBO).toBe(5);
    const game = createGame(SPECS, LEVELS);
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    game.mur.bestChain = 4;
    game.mur.notes = 9;
    clearRoom(game);
    run(game, TIMES.salleFinie + 0.05);
    expect(game.level).toBe(1);
    expect(game.mur.bestChain).toBe(4);
    expect(game.mur.notes).toBe(9);
    expect(game.mur.chain).toBe(0);
  });

  it("lets the photos fall straight down in every room with reduced motion", () => {
    const game = createGame(SPECS, LEVELS, false, true);
    expect(game.mur.still).toBe(true);
    wake(game, false);
    press(game, SPECS, 0);
    toPlay(game);
    clearRoom(game);
    run(game, TIMES.salleFinie + 0.05);
    expect(game.level).toBe(1);
    expect(game.mur.still).toBe(true);
    expect(createGame(SPECS, LEVELS).mur.still).toBe(false);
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
