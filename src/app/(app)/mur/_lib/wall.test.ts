import { describe, expect, it } from "vitest";
import { EXHIBITS, findExhibit, openRooms } from "@/content/museum";
import { yearAt } from "./art";
import {
  EFFACEUR,
  FIELD,
  LIVES,
  MEMORY,
  POINTS,
  POWERS,
  TIME,
  WIDE_SECONDS,
  createMur,
  placeOnTimeline,
  yearY,
  fadeTitle,
  hitsFor,
  lastBrickNear,
  launch,
  rowOrder,
  rowProgress,
  step,
  type Mur,
  type MurBrick,
  type MurEvent,
} from "./wall";

const ROOMS = openRooms().map((r) => r.slug);
const SPECS = EXHIBITS.filter((e) => ROOMS.includes(e.room)).map(({ id, room, kind, year }) => ({ id, room, kind, year }));
const still = { move: 0, aim: null };
const fresh = () => createMur(SPECS, ROOMS, { slow: false });

/** Sends one ball straight up into a brick from just below it, and returns the frame's events. */
function shoot(mur: Mur, id: string): MurEvent[] {
  const brick = mur.bricks.find((b) => b.id === id)!;
  mur.phase = "jeu";
  mur.balls = [{ x: brick.x + brick.w / 2, y: brick.y + brick.h + 9, vx: 0, vy: -mur.speed, r: 8 }];
  return step(mur, 0.02, still);
}

/** Breaks a brick of the bottom row by shooting it as many times as it takes. */
function breakBrick(mur: Mur, id: string): MurEvent[] {
  const events: MurEvent[] = [];
  const brick = mur.bricks.find((b) => b.id === id)!;
  for (let shot = 0; brick.alive; shot += 1) {
    if (shot > 10) throw new Error(`${id} cannot be reached from below`);
    events.push(...shoot(mur, id));
  }
  return events;
}

describe("Le Mur de l’Oubli", () => {
  it("builds the wall from the museum: one column per room, one brick per exhibit", () => {
    const mur = fresh();
    expect(mur.rows).toEqual(ROOMS);
    expect(mur.bricks).toHaveLength(SPECS.length);
    for (const room of ROOMS) expect(mur.bricks.filter((b) => b.room === room)).toHaveLength(7);
    expect(mur.bricks.every((b) => b.left === hitsFor(b.kind))).toBe(true);
    expect(hitsFor("futur")).toBeGreaterThan(hitsFor("reel"));
    for (const b of mur.bricks) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(FIELD.w);
    }
  });

  it("mixes each row: real facts, with the two souvenirs set among them", () => {
    const row = rowOrder(SPECS.filter((s) => s.room === "espace"));
    expect(row.map((s) => s.kind).join(" ")).toBe("reel futur reel reel reel futur reel");
  });

  it("keeps the ball on the paddle until it is launched", () => {
    const mur = fresh();
    step(mur, 0.1, { move: 0, aim: 100 });
    expect(mur.balls[0].x).toBeCloseTo(100);
    expect(mur.balls[0].vy).toBe(0);
    launch(mur);
    expect(mur.phase).toBe("jeu");
    expect(mur.balls[0].vy).toBeLessThan(0);
  });

  it("cracks a brick, then breaks it, scoring each blow", () => {
    const mur = fresh();
    const id = mur.bricks.find((b) => b.room === "societe" && b.kind === "reel")!.id;
    const first = shoot(mur, id);
    expect(first).toContainEqual({ type: "touche", id });
    expect(first).not.toContainEqual({ type: "casse", id });
    const second = shoot(mur, id);
    expect(second).toContainEqual({ type: "casse", id, note: 0 });
    expect(mur.score).toBe(10 + 10 + 50);
  });

  it("frees the room’s souvenirs when its whole row is broken", () => {
    const mur = fresh();
    const events = mur.bricks.filter((b) => b.room === "societe").flatMap((b) => breakBrick(mur, b.id));
    expect(events.filter((e) => e.type === "rangee")).toEqual([{ type: "rangee", room: "societe" }]);
    expect(mur.cleared).toEqual(["societe"]);
    expect(rowProgress(mur, "societe")).toEqual({ broken: 7, total: 7 });
  });

  it("hides its three bonuses in real exhibits of the museum", () => {
    expect(Object.values(POWERS).sort()).toEqual(["ciseaux", "fusee", "large"]);
    for (const id of Object.keys(POWERS)) expect(findExhibit(id)?.kind).toBe("reel");
  });

  it("drops a bonus when its brick breaks, and the paddle catches it", () => {
    const mur = fresh();
    for (const b of mur.bricks) if (b.room !== "espace") b.alive = false;
    const events = breakBrick(mur, "espace-05");
    expect(events).toContainEqual({ type: "bonus-tombe", power: "large", from: "espace-05" });
    mur.balls = [{ x: 400, y: 300, vx: 0, vy: -100, r: 8 }];
    const item = mur.falling[0];
    item.x = mur.paddle.x;
    item.y = mur.paddle.y - item.h;
    const caught = step(mur, 0.02, still);
    expect(caught).toContainEqual({ type: "bonus", power: "large", from: "espace-05" });
    step(mur, 0.02, still);
    expect(mur.paddle.w).toBeGreaterThan(mur.paddle.base);
    expect(mur.wide).toBeGreaterThan(WIDE_SECONDS - 1);
  });

  it("« Les ciseaux » split every ball in two", () => {
    const mur = fresh();
    launch(mur);
    mur.balls[0].y = 300;
    mur.falling = [{ x: mur.paddle.x, y: mur.paddle.y - 10, w: 60, h: 20, power: "ciseaux", from: "sante-01" }];
    step(mur, 0.01, still);
    expect(mur.balls).toHaveLength(2);
    expect(mur.balls[0].vx).toBeCloseTo(-mur.balls[1].vx);
  });

  it("« Fusée réutilisable » sends a lost ball back up, once", () => {
    const mur = fresh();
    launch(mur);
    mur.net = true;
    mur.balls = [{ x: 400, y: FIELD.h + 20, vx: 0, vy: 300, r: 8 }];
    expect(step(mur, 0.02, still)).toContainEqual({ type: "filet" });
    expect(mur.balls).toHaveLength(1);
    expect(mur.balls[0].vy).toBeLessThan(0);
    expect(mur.net).toBe(false);
    expect(mur.lives).toBe(LIVES);
  });

  it("loses a ball below the paddle, and the game after the last one", () => {
    const mur = fresh();
    for (let life = LIVES - 1; life >= 0; life -= 1) {
      launch(mur);
      mur.balls = [{ x: 400, y: FIELD.h + 20, vx: 0, vy: 300, r: 8 }];
      const events = step(mur, 0.02, still);
      expect(events).toContainEqual({ type: "balle-perdue", lives: life });
    }
    expect(mur.phase).toBe("perdu");
    expect(step(mur, 0.02, still)).toEqual([]);
  });

  it("is won when the last brick falls", () => {
    const mur = fresh();
    const last = mur.bricks.find((b) => b.room === "societe")!;
    for (const b of mur.bricks) if (b !== last) b.alive = false;
    const events = breakBrick(mur, last.id);
    // Its photo falls first: the game is won once it is caught or gone.
    for (let t = 0; t < 10 && mur.phase !== "gagne"; t += 0.02) events.push(...step(mur, 0.02, still));
    expect(events).toContainEqual({ type: "gagne" });
    expect(mur.phase).toBe("gagne");
  });

  it("gives a souvenir’s title back letter by letter, always the same way", () => {
    const title = "La première salade lunaire";
    expect(fadeTitle(title, 1)).toBe(title);
    expect(fadeTitle(title, 0).replace(/[░ ]/g, "")).toBe("");
    expect(fadeTitle(title, 0.5)).toBe(fadeTitle(title, 0.5));
    const shown = (s: string) => [...s].filter((c) => c !== "░").length;
    expect(shown(fadeTitle(title, 0.3))).toBeLessThanOrEqual(shown(fadeTitle(title, 0.7)));
  });
});

describe("the wall of years", () => {
  const overlap = (a: MurBrick, b: MurBrick) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("never lays two bricks over each other, and keeps them all inside the wall", () => {
    const { bricks } = fresh();
    for (let i = 0; i < bricks.length; i += 1) for (let j = i + 1; j < bricks.length; j += 1) expect(overlap(bricks[i], bricks[j]), `${bricks[i].id} ${bricks[j].id}`).toBe(false);
    for (const b of bricks) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(FIELD.w);
      expect(b.y).toBeGreaterThanOrEqual(TIME.top - TIME.brick);
      expect(b.y + b.h).toBeLessThanOrEqual(TIME.bottom + TIME.brick);
    }
  });

  it("stands each brick at the height of its year", () => {
    for (const b of fresh().bricks) {
      const year = SPECS.find((s) => s.id === b.id)!.year;
      expect(Math.abs(yearAt(b.y + b.h / 2) - year), b.id).toBeLessThanOrEqual(1);
    }
  });

  it("puts every souvenir du futur above today, behind the real facts", () => {
    for (const b of fresh().bricks) {
      if (b.kind === "futur") expect(b.y + b.h / 2).toBeLessThan(yearY(2026.5));
      else expect(b.y + b.h / 2).toBeGreaterThan(yearY(2026.5));
    }
  });

  it("gives each room its own column", () => {
    const { bricks } = fresh();
    const span = (room: string) => {
      const row = bricks.filter((b) => b.room === room);
      return [Math.min(...row.map((b) => b.x)), Math.max(...row.map((b) => b.x + b.w))];
    };
    ROOMS.forEach((room, i) => {
      if (i === 0) return;
      expect(span(ROOMS[i - 1])[1]).toBeLessThanOrEqual(span(room)[0]);
    });
  });

  it("spreads a room's cases across a whole screen, in lanes no wider than a case", () => {
    const mur = fresh();
    const row = mur.bricks.filter((b) => b.room === "espace");
    placeOnTimeline(row, [{ key: "espace", x: 24, w: 752 }], (b) => b.room, { h: 60, maxLaneW: 108 });
    for (let i = 0; i < row.length; i += 1) for (let j = i + 1; j < row.length; j += 1) expect(overlap(row[i], row[j])).toBe(false);
    for (const b of row) {
      expect(b.w).toBeLessThanOrEqual(108);
      expect(b.h).toBe(60);
      expect(b.x).toBeGreaterThanOrEqual(24);
      expect(b.x + b.w).toBeLessThanOrEqual(776);
    }
  });
});

describe("combos, the tune and the last brick", () => {
  it("counts a combo from the second brick broken in one rally, and scores it again up to ×5", () => {
    const mur = fresh();
    const three = mur.bricks.filter((b) => b.room === "societe" && b.kind === "reel").slice(0, 3);
    const events = three.flatMap((b) => breakBrick(mur, b.id));
    const combos = events.filter((e) => e.type === "combo");
    expect(combos.map((e) => (e as { n: number }).n)).toEqual([2, 3]);
    expect(combos[1]).toEqual({ type: "combo", n: 3, points: POINTS.casse * 3, id: three[2].id });
    expect(mur.score).toBe(3 * 2 * POINTS.touche + 3 * POINTS.casse + POINTS.casse * (1 + 2));
    expect(mur.chain).toBe(3);
    expect(mur.bestChain).toBe(3);
  });

  it("starts a new rally when the ball touches the paddle", () => {
    const mur = fresh();
    breakBrick(mur, mur.bricks.find((b) => b.kind === "reel")!.id);
    expect(mur.chain).toBe(1);
    launch(mur);
    mur.balls = [{ x: mur.paddle.x + mur.paddle.w / 2, y: mur.paddle.y - 10, vx: 0, vy: 200, r: 8 }];
    expect(step(mur, 0.02, still)).toContainEqual({ type: "raquette" });
    expect(mur.chain).toBe(0);
    expect(mur.bestChain).toBe(1);
  });

  it("numbers the broken bricks, for the notes of the lullaby", () => {
    const mur = fresh();
    const ids = mur.bricks.filter((b) => b.kind === "reel").slice(0, 3).map((b) => b.id);
    const notes = ids.flatMap((id) => breakBrick(mur, id)).flatMap((e) => (e.type === "casse" ? [e.note] : []));
    expect(notes).toEqual([0, 1, 2]);
    expect(mur.notes).toBe(3);
  });

  it("sees a ball coming at the last brick of a room", () => {
    const mur = fresh();
    const row = mur.bricks.filter((b) => b.room === "societe");
    for (const b of row.slice(1)) b.alive = false;
    const last = row[0];
    const cx = last.x + last.w / 2;
    const below = last.y + last.h / 2 + 50;
    mur.phase = "jeu";
    mur.balls = [{ x: cx, y: below, vx: 0, vy: -300, r: 8 }];
    expect(lastBrickNear(mur)).toBe(true);
    mur.balls = [{ x: cx, y: below, vx: 0, vy: 300, r: 8 }];
    expect(lastBrickNear(mur)).toBe(false);
    mur.balls = [{ x: cx, y: below + 200, vx: 0, vy: -300, r: 8 }];
    expect(lastBrickNear(mur)).toBe(false);
    row[1].alive = true;
    mur.balls = [{ x: cx, y: below, vx: 0, vy: -300, r: 8 }];
    expect(lastBrickNear(mur)).toBe(false);
  });
});

describe("catch the memory", () => {
  /** Steps the wall for `seconds`, the paddle following `aim` (a function of the wall) or standing still. */
  function play(mur: Mur, seconds: number, aim?: (mur: Mur) => number | null): MurEvent[] {
    const events: MurEvent[] = [];
    for (let t = 0; t < seconds; t += 0.02) events.push(...step(mur, 0.02, { move: 0, aim: aim ? aim(mur) : null }));
    return events;
  }
  /** A real exhibit without a bonus, with nothing just under it (so a ball can be sent at it from below). */
  const plain = (mur: Mur) =>
    mur.bricks.find(
      (b) =>
        b.kind === "reel" &&
        !POWERS[b.id] &&
        !mur.bricks.some((o) => o !== b && o.alive && o.x < b.x + b.w && b.x < o.x + o.w && o.y > b.y && o.y < b.y + b.h + 30),
    )!;

  it("lets a broken brick's photo fall from where the brick was", () => {
    const mur = fresh();
    const brick = plain(mur);
    breakBrick(mur, brick.id);
    expect(mur.memories).toHaveLength(1);
    const memory = mur.memories[0];
    expect(memory.id).toBe(brick.id);
    expect(memory.w).toBe(MEMORY.size);
    expect(memory.x0 + MEMORY.size / 2).toBeCloseTo(brick.x + brick.w / 2);
    expect(memory.y + MEMORY.size / 2).toBeGreaterThanOrEqual(brick.y + brick.h / 2);
  });

  it("drops a bonus, not a photo, from a bonus brick", () => {
    const mur = fresh();
    for (const b of mur.bricks) if (b.id !== "espace-05") b.alive = false;
    breakBrick(mur, "espace-05");
    expect(mur.memories).toHaveLength(0);
    expect(mur.falling).toHaveLength(1);
  });

  it("forgets a photo nobody catches, once it falls below the wall", () => {
    const mur = fresh();
    const brick = plain(mur);
    breakBrick(mur, brick.id);
    mur.balls = [{ x: 400, y: 200, vx: 0, vy: -1, r: 8 }];
    mur.paddle.x = 0;
    const events = play(mur, 8, (m) => (m.memories[0] && m.memories[0].x0 > FIELD.w / 2 ? 60 : FIELD.w - 60));
    expect(events).toContainEqual({ type: "oublie", id: brick.id });
    expect(events).not.toContainEqual({ type: "souvenir", id: brick.id });
    expect(mur.memories).toHaveLength(0);
  });

  it("puts a caught photo in the album, for its points", () => {
    const mur = fresh();
    const brick = plain(mur);
    breakBrick(mur, brick.id);
    mur.balls = [{ x: 400, y: 200, vx: 0, vy: -1, r: 8 }];
    const before = mur.score;
    const events = play(mur, 8, (m) => (m.memories[0] ? m.memories[0].x + MEMORY.size / 2 : null));
    expect(events).toContainEqual({ type: "souvenir", id: brick.id });
    expect(events).not.toContainEqual({ type: "oublie", id: brick.id });
    expect(mur.score).toBeGreaterThanOrEqual(before + POINTS.souvenir);
    expect(mur.memories).toHaveLength(0);
  });

  it("counts a caught bonus capsule in the album too", () => {
    const mur = fresh();
    launch(mur);
    mur.balls[0].y = 300;
    mur.falling = [{ x: mur.paddle.x, y: mur.paddle.y - 10, w: 60, h: 20, power: "large", from: "espace-05" }];
    expect(step(mur, 0.01, still)).toContainEqual({ type: "souvenir", id: "espace-05" });
  });

  it("keeps a photo falling after a lost ball, while the next ball waits", () => {
    const mur = fresh();
    breakBrick(mur, plain(mur).id);
    mur.balls = [{ x: 400, y: FIELD.h + 20, vx: 0, vy: 300, r: 8 }];
    expect(step(mur, 0.02, still)).toContainEqual({ type: "balle-perdue", lives: LIVES - 1 });
    expect(mur.phase).toBe("pret");
    expect(mur.memories).toHaveLength(1);
    const y = mur.memories[0].y;
    step(mur, 0.1, still);
    expect(mur.memories[0].y).toBeGreaterThan(y);
  });

  it("waits for the last photos before the wall is won, without losing a life", () => {
    const mur = createMur(SPECS, ROOMS, { slow: false, effaceur: false });
    const last = plain(mur);
    for (const b of mur.bricks) if (b !== last) b.alive = false;
    const events = breakBrick(mur, last.id);
    expect(events).not.toContainEqual({ type: "gagne" });
    expect(mur.stage).toBe("vide");
    expect(mur.balls).toHaveLength(0);
    mur.paddle.x = 0;
    const later = play(mur, 3, (m) => (m.memories[0] && m.memories[0].x0 > FIELD.w / 2 ? 60 : FIELD.w - 60));
    expect(mur.lives).toBe(LIVES);
    later.push(...play(mur, 6, (m) => (m.memories[0] && m.memories[0].x0 > FIELD.w / 2 ? 60 : FIELD.w - 60)));
    const forgot = later.findIndex((e) => e.type === "oublie");
    const won = later.findIndex((e) => e.type === "gagne");
    expect(forgot).toBeGreaterThanOrEqual(0);
    expect(won).toBeGreaterThan(forgot);
    expect(mur.phase).toBe("gagne");
  });
});

describe("L’Effaceur", () => {
  /** A wall of the /mur page with its finale, every brick already broken: one step brings L'Effaceur. */
  function toEffaceur(slow = false, lives = LIVES): { mur: Mur; events: MurEvent[] } {
    const mur = createMur(SPECS, ROOMS, { slow, effaceur: true });
    mur.lives = lives;
    for (const b of mur.bricks) b.alive = false;
    launch(mur);
    return { mur, events: step(mur, 0.02, still) };
  }
  /** Sends a ball straight up into L'Effaceur from just below it, and returns the frame's events. */
  function strike(mur: Mur): MurEvent[] {
    const boss = mur.effaceur!;
    mur.phase = "jeu";
    mur.balls = [{ x: boss.x + boss.w / 2, y: boss.y + boss.h + 9, vx: 0, vy: -mur.speed, r: 8 }];
    return step(mur, 0.02, still);
  }
  /** A ball standing still in the empty middle of the field: the fight goes on without anything hit. */
  const waiting = (mur: Mur) => {
    mur.phase = "jeu";
    mur.balls = [{ x: 400, y: 520, vx: 0, vy: 0, r: 8 }];
  };

  it("comes once the wall is empty and its photos are gone", () => {
    const { mur, events } = toEffaceur();
    expect(events).toContainEqual({ type: "effaceur-arrive" });
    expect(events).not.toContainEqual({ type: "gagne" });
    expect(mur.stage).toBe("effaceur");
    expect(mur.phase).toBe("pret");
    expect(mur.balls).toHaveLength(1);
    expect(mur.effaceur!.hp).toBe(EFFACEUR.hp);
  });

  it("gives a second ball to a player down to the last one", () => {
    const { mur, events } = toEffaceur(false, 1);
    expect(events).toContainEqual({ type: "renfort" });
    expect(mur.lives).toBe(2);
    expect(toEffaceur(false, 3).events).not.toContainEqual({ type: "renfort" });
  });

  it("is beaten in 8 blows (5 in slow mode), for its points", () => {
    const { mur } = toEffaceur();
    const before = mur.score;
    const events: MurEvent[] = [];
    for (let blow = 0; blow < EFFACEUR.hp; blow += 1) events.push(...strike(mur));
    const hits = events.filter((e) => e.type === "effaceur-touche").map((e) => (e as { hp: number }).hp);
    expect(hits).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
    expect(events).toContainEqual({ type: "effaceur-vaincu" });
    expect(events.findIndex((e) => e.type === "gagne")).toBeGreaterThan(events.findIndex((e) => e.type === "effaceur-vaincu"));
    expect(mur.phase).toBe("gagne");
    expect(mur.score - before).toBe(EFFACEUR.hp * POINTS.effaceur + POINTS.vaincu);
    expect(toEffaceur(true).mur.effaceur!.hp).toBe(EFFACEUR.hpSlow);
  });

  it("takes one blow from each ball that hits it in the same frame", () => {
    const { mur } = toEffaceur();
    const boss = mur.effaceur!;
    mur.phase = "jeu";
    mur.balls = [
      { x: boss.x + 20, y: boss.y + boss.h + 9, vx: 0, vy: -mur.speed, r: 8 },
      { x: boss.x + boss.w - 20, y: boss.y + boss.h + 9, vx: 0, vy: -mur.speed, r: 8 },
    ];
    step(mur, 0.02, still);
    expect(mur.effaceur!.hp).toBe(EFFACEUR.hp - 2);
  });

  it("brings a broken brick back as fog, worth little: no photo, no room", () => {
    const { mur } = toEffaceur();
    waiting(mur);
    const events: MurEvent[] = [];
    for (let t = 0; t < EFFACEUR.fogEvery + 0.1; t += 0.02) events.push(...step(mur, 0.02, still));
    const fog = mur.bricks.filter((b) => b.alive);
    expect(fog).toHaveLength(1);
    expect(fog[0].fog).toBe(true);
    expect(events).toContainEqual({ type: "brouillard", id: fog[0].id });
    mur.erasers = [];
    const before = mur.score;
    const broken = shoot(mur, fog[0].id);
    expect(fog[0].alive).toBe(false);
    expect(mur.memories).toHaveLength(0);
    expect(broken.some((e) => e.type === "rangee" || e.type === "combo")).toBe(false);
    expect(mur.score - before).toBe(POINTS.brouillard);
  });

  it("drops erasers that shrink the paddle", () => {
    const { mur } = toEffaceur();
    waiting(mur);
    mur.erasers = [{ x: mur.paddle.x + 10, y: mur.paddle.y - 10, w: 24, h: 16 }];
    expect(step(mur, 0.02, still)).toContainEqual({ type: "gomme" });
    step(mur, 0.02, still);
    expect(mur.paddle.w).toBe(Math.round(mur.paddle.base * EFFACEUR.shrinkTo));
  });

  it("drops an eraser from itself every few seconds", () => {
    const { mur } = toEffaceur();
    waiting(mur);
    mur.paddle.x = 0;
    for (let t = 0; t < EFFACEUR.eraserEvery + 0.1; t += 0.02) step(mur, 0.02, { move: 0, aim: 40 });
    expect(mur.erasers.length).toBeGreaterThan(0);
  });

  it("keeps its wounds when a ball is lost, but the erasers and the small paddle go", () => {
    const { mur } = toEffaceur();
    strike(mur);
    mur.shrink = 3;
    mur.erasers = [{ x: 100, y: 200, w: 24, h: 16 }];
    mur.balls = [{ x: 400, y: FIELD.h + 20, vx: 0, vy: 300, r: 8 }];
    expect(step(mur, 0.02, still)).toContainEqual({ type: "balle-perdue", lives: LIVES - 1 });
    expect(mur.effaceur!.hp).toBe(EFFACEUR.hp - 1);
    expect(mur.erasers).toEqual([]);
    expect(mur.shrink).toBe(0);
  });

  it("takes no blow from a ball caught above it, between it and the ceiling", () => {
    const { mur } = toEffaceur();
    const boss = mur.effaceur!;
    mur.phase = "jeu";
    mur.balls = [{ x: boss.x + boss.w / 2, y: Math.max(8, boss.y - 9), vx: 0, vy: -mur.speed, r: 8 }];
    for (let t = 0; t < 1; t += 1 / 60) step(mur, 1 / 60, { move: 0, aim: 40 });
    expect(boss.hp).toBe(EFFACEUR.hp);
  });

  it("brings its fog and its erasers more slowly in slow mode", () => {
    const fast = toEffaceur().mur;
    const slow = toEffaceur(true).mur;
    for (const mur of [fast, slow]) {
      waiting(mur);
      mur.paddle.x = 0;
      for (let t = 0; t < EFFACEUR.fogEvery + 0.1; t += 0.02) step(mur, 0.02, { move: 0, aim: 40 });
    }
    expect(fast.bricks.some((b) => b.alive && b.fog)).toBe(true);
    expect(slow.bricks.some((b) => b.alive && b.fog)).toBe(false);
    expect(slow.effaceur!.eraser).toBeGreaterThan(0);
    expect(EFFACEUR.eraserEverySlow).toBeGreaterThan(EFFACEUR.eraserEvery);
  });
});

describe("a whole game, played by the rules alone", () => {
  /** A player who keeps the paddle under the first ball, a little off centre so the ball goes everywhere. */
  function play(mur: Mur, seconds: number): { events: MurEvent[]; at: Map<string, number> } {
    const events: MurEvent[] = [];
    const at = new Map<string, number>();
    launch(mur);
    for (let t = 0; t < seconds && mur.phase !== "gagne" && mur.phase !== "perdu"; t += 1 / 60) {
      if (mur.phase === "pret") launch(mur);
      const ball = mur.balls[0];
      const memory = mur.memories[0];
      const aim = ball ? ball.x + Math.sin(t * 0.9) * mur.paddle.w * 0.35 : memory ? memory.x + memory.w / 2 : null;
      for (const e of step(mur, 1 / 60, { move: 0, aim })) {
        events.push(e);
        if (!at.has(e.type)) at.set(e.type, t);
      }
    }
    return { events, at };
  }

  it("breaks the wall, lets the last photos fall, then fights L’Effaceur for a while before winning", () => {
    const mur = createMur(SPECS, ROOMS, { slow: false, effaceur: true });
    const { events, at } = play(mur, 1200);
    expect(mur.phase).toBe("gagne");
    expect(events.filter((e) => e.type === "rangee")).toHaveLength(ROOMS.length);
    expect(events.some((e) => e.type === "souvenir")).toBe(true);
    const arrive = events.findIndex((e) => e.type === "effaceur-arrive");
    expect(arrive).toBeGreaterThan(events.findLastIndex((e) => e.type === "rangee"));
    expect(events.filter((e) => e.type === "effaceur-touche")).toHaveLength(EFFACEUR.hp);
    // A real fight, not a ball rattling between it and the ceiling.
    expect(at.get("gagne")! - at.get("effaceur-arrive")!).toBeGreaterThan(8);
  });

  it("lets a photo still falling finish before L’Effaceur comes down", () => {
    const mur = createMur(SPECS, ROOMS, { slow: false, effaceur: true });
    const last = mur.bricks.find((b) => b.kind === "reel" && !POWERS[b.id] && b.y > 300)!;
    for (const b of mur.bricks) if (b !== last) b.alive = false;
    const events = breakBrick(mur, last.id);
    expect(mur.stage).toBe("vide");
    expect(events).not.toContainEqual({ type: "effaceur-arrive" });
    mur.paddle.x = 0;
    for (let t = 0; t < 8 && mur.stage === "vide"; t += 0.02) events.push(...step(mur, 0.02, { move: 0, aim: mur.memories[0] && mur.memories[0].x0 > 400 ? 60 : 740 }));
    const gone = events.findIndex((e) => e.type === "oublie");
    expect(gone).toBeGreaterThanOrEqual(0);
    expect(events.findIndex((e) => e.type === "effaceur-arrive")).toBeGreaterThan(gone);
    expect(mur.lives).toBe(LIVES);
  });
});

describe("reduced motion", () => {
  it("lets the photos fall straight down", () => {
    const mur = createMur(SPECS, ROOMS, { slow: false, still: true });
    const brick = mur.bricks.find((b) => b.kind === "reel" && !POWERS[b.id] && b.y > 300)!;
    for (const b of mur.bricks) if (b !== brick && b.room === brick.room) continue;
    breakBrick(mur, brick.id);
    const memory = mur.memories[0];
    mur.paddle.x = memory.x0 > 400 ? 0 : 700;
    for (let t = 0; t < 1; t += 0.02) {
      step(mur, 0.02, still);
      expect(memory.x).toBe(memory.x0);
    }
  });
});
