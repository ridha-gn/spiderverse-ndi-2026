import { describe, expect, it } from "vitest";
import type { BrickSpec } from "../../(app)/mur/_lib/wall";
import { TIMES, advanceGame, createGame, press, setPaused, wake, type Game } from "./arcade-game";
import { createPainter, type Exhibit } from "./mur-screen";

const NB = " ";
const SPECS: BrickSpec[] = ["espace", "sante"].flatMap((room) =>
  Array.from({ length: 7 }, (_, i) => ({ id: `${room}-${i}`, room, kind: i === 2 ? ("futur" as const) : ("reel" as const), year: 2010 + i })),
);
const LEVELS = [
  { room: "espace", name: "Salle Espace" },
  { room: "sante", name: "Salle Santé" },
];
const EXHIBITS = new Map<string, Exhibit>(SPECS.map((s) => [s.id, { title: `Réussite ${s.id}`, year: s.year, kind: s.kind }]));

/** A canvas that draws nothing but remembers every text written on it. */
function fakeCanvas() {
  const texts: string[] = [];
  const gradient = { addColorStop: () => undefined };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "fillText") return (value: string) => texts.push(value);
      if (key === "measureText") return (value: string) => ({ width: value.length * 11 });
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      return () => undefined;
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

function setup() {
  const { ctx, texts } = fakeCanvas();
  const painter = createPainter(ctx, 1, EXHIBITS, false);
  const game = createGame(SPECS, LEVELS);
  let time = 0;
  const draw = (g: Game, touch = false) => {
    texts.length = 0;
    time += 1 / 60;
    painter.draw(g, { time, dt: 1 / 60, best: 300, touch });
    return texts.join(" | ");
  };
  return { painter, game, draw };
}
const run = (game: Game, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) advanceGame(game, 1 / 60, { move: 0, aim: null }, SPECS);
};

describe("the museum screen of Le Mur de l’Oubli", () => {
  it("shows the screen asleep, then the welcome with the keys or the touch controls", () => {
    const { game, draw } = setup();
    expect(draw(game)).toContain("Approchez-vous de la console pour jouer");
    wake(game, false);
    expect(draw(game)).toContain("Appuyez sur Espace pour commencer");
    expect(draw(game, true)).toContain("Touchez « Commencer »");
    expect(draw(game)).toContain("Un souvenir du futur, imaginé · 3 coups");
  });

  it("shows the room's card, the countdown, then the game with its bands", () => {
    const { game, draw } = setup();
    wake(game, false);
    press(game, SPECS, 0);
    expect(draw(game)).toContain("Salle Espace");
    run(game, TIMES.salle + 0.1);
    expect(draw(game).split(" | ")).toContain("3");
    run(game, TIMES.compte);
    const playing = draw(game);
    expect(playing).toContain("SCORE");
    expect(playing).toContain("1 / 2");
    expect(playing).toContain("2010"); // the years on the cases' plinths
  });

  it("draws the shards, points, combo and the falling photo of the memory found (its year, not a sentence), and the bonuses", () => {
    const { painter, game, draw } = setup();
    wake(game, false);
    press(game, SPECS, 0);
    run(game, TIMES.salle + TIMES.compte + 0.1);
    const found = game.mur.bricks.find((b) => b.kind === "futur")!;
    found.alive = false;
    // Two cases in one rally, as the wall's rules report them: the second one is a combo.
    game.mur.chain = 2;
    painter.feed(
      [
        { type: "casse", id: game.mur.bricks.find((b) => b.kind === "reel")!.id, note: 0 },
        { type: "casse", id: found.id, note: 1 },
        { type: "combo", n: 2, points: 100, id: found.id },
      ],
      game,
    );
    painter.feed([{ type: "bonus", power: "large", from: "x" }, { type: "balle-perdue", lives: 2 }], game);
    game.mur.falling.push({ x: 300, y: 300, w: 60, h: 20, power: "ciseaux", from: "x" });
    // Its photo falls, as the wall's rules let it.
    game.mur.memories.push({ id: found.id, x: 500, y: 300, w: 56, h: 56, x0: 500, age: 0.4, seed: 0.2 });
    game.mur.net = true;
    game.mur.wide = 9;
    const shown = draw(game);
    expect(shown).toContain("COMBO");
    // The photo carries the year, and says when the memory is imagined; the title is not written on it.
    expect(shown).toContain(String(EXHIBITS.get(found.id)!.year));
    expect(shown).toContain("Souvenir du futur — imaginé");
    expect(shown).not.toContain(`Réussite ${found.id}`);
    expect(shown).toContain("Vue large");
    expect(shown).toContain("CRISPR");
    expect(shown).toContain("Fusée prête");
  });

  it("says when a room is set free, pauses, and ends on the results with the new record", () => {
    const { game, draw } = setup();
    wake(game, false);
    press(game, SPECS, 0);
    run(game, TIMES.salle + TIMES.compte + 0.1);
    setPaused(game, true);
    expect(draw(game)).toContain("Pause");
    setPaused(game, false);
    for (const b of game.mur.bricks) b.alive = false;
    game.mur.cleared.push("espace");
    run(game, 1 / 60);
    expect(draw(game)).toContain(`Salle libérée${NB}!`);
    press(game, SPECS, 0);
    run(game, TIMES.salle + TIMES.compte + 0.1);
    game.mur.lives = 1;
    game.mur.balls = [];
    game.mur.score = 900;
    run(game, 1 / 60);
    const results = draw(game);
    expect(game.screen).toBe("resultats");
    expect(results).toContain("Le mur tient bon… pour cette fois.");
    expect(results).toContain(`Nouveau record${NB}!`);
    expect(results).toContain("1 / 2"); // one room of two set free
  });

  it("ends with the finale: L’Effaceur's card, its strength, and the results when it is beaten", () => {
    const { game, draw } = setup();
    wake(game, false);
    press(game, SPECS, 0);
    for (const room of ["espace", "sante"]) {
      run(game, TIMES.salle + TIMES.compte + 0.1);
      for (const b of game.mur.bricks) b.alive = false;
      game.mur.memories = [];
      game.mur.cleared.push(room);
      run(game, 1 / 60);
      press(game, SPECS, 0);
    }
    const card = draw(game);
    expect(card).toContain("FINALE");
    expect(card).toContain("L’Effaceur");
    expect(card).toContain("Il efface le passé. Touchez-le huit fois.");
    run(game, TIMES.salle + TIMES.compte + 0.1);
    expect(draw(game)).toContain("L’EFFACEUR");
    const boss = game.mur.effaceur!;
    boss.hp = 1;
    game.mur.balls = [{ x: boss.x + boss.w / 2, y: boss.y + boss.h + 9, vx: 0, vy: -game.mur.speed, r: 8 }];
    run(game, 1 / 60);
    const results = draw(game);
    expect(game.screen).toBe("resultats");
    expect(results).toContain(`L’Effaceur vaincu${NB}! Le musée est sauvé.`);
    expect(results).toContain("Souvenirs retrouvés");
    expect(results).toContain("2 / 2");
  });
});
