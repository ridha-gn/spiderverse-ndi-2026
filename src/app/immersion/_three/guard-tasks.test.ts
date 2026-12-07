import { describe, expect, it } from "vitest";
import { GUARD_LINES, challengesSolved, guardLine, guardReaction, type GuardLine } from "../_lib/guard-lines";
import { ENERGY_MAX, ENERGY_PER_CUP, newCoffee, pressCoffee } from "../../cyber-escape/_lib/room-life";
import { standable } from "./guard-path";
import {
  COFFEE_SPOT,
  DOOR_SPOT,
  GUARD,
  OFFER,
  POUR,
  TASK_TIMES,
  assignTask,
  carriedItem,
  cupOffered,
  drinkHandedCup,
  guardClip,
  guardGaze,
  guardReach,
  guardSolid,
  newGuard,
  stepGuard,
  takeCup,
  type Clip,
  type GuardInput,
  type GuardState,
  type Point,
} from "./guard-plan";

const DT = 1 / 30;
const DOORWAY: Point = { x: 0.5, z: -1.4 }; // where the visitor comes in
const RACKS_FRONT: Point = { x: 7.4, z: -8.3 }; // where the visitor solves the third challenge
const FORENSICS_FRONT: Point = { x: -7.1, z: -6 };
const EXIT_FRONT: Point = { x: 6.6, z: -12.6 }; // where the visitor opens the exit door

type Run = { g: GuardState; cues: GuardLine[]; clips: Clip[]; time: number };

/** Runs him until `until` (or `limit` seconds), checking at every step that he never jumps, slides or walks through furniture. */
function runUntil(g: GuardState, until: (g: GuardState) => boolean, input: Partial<GuardInput> & { visitor: Point | null }, limit = 120): Run {
  const cues: GuardLine[] = [];
  const clips: Clip[] = [];
  let time = 0;
  while (!until(g) && time < limit) {
    const before = g;
    g = stepGuard(g, { dt: DT, using: false, reduced: false, ...input });
    time += DT;
    if (g.cue) cues.push(g.cue);
    const clip = guardClip(g, input.reduced ?? false);
    if (clips.at(-1) !== clip) clips.push(clip);
    if (!input.reduced) {
      // Never a jump: at most a walking step (or the smooth slide out of / into the chair).
      const chair = g.phase === "rising" || g.phase === "sitting";
      expect(Math.hypot(g.x - before.x, g.z - before.z)).toBeLessThanOrEqual(chair ? 0.06 : GUARD.speed * DT + 1e-6);
      // Never a snap of the body: turns at most 3 radians per second.
      expect(Math.abs(Math.atan2(Math.sin(g.yaw - before.yaw), Math.cos(g.yaw - before.yaw)))).toBeLessThanOrEqual(3 * DT + 1e-9);
      // Walking, he walks forwards, never sideways.
      if (clip === "walk" && Math.hypot(g.x - before.x, g.z - before.z) > 1e-6) {
        const heading = Math.atan2(g.x - before.x, g.z - before.z);
        expect(Math.abs(Math.atan2(Math.sin(heading - g.yaw), Math.cos(heading - g.yaw)))).toBeLessThan(0.7);
      }
      // Standing in the room, he never stands in the furniture.
      if (g.phase === "route" || g.phase === "stand") expect(standable(g)).toBe(true);
    }
  }
  return { g, cues, clips, time };
}

const facing = (g: GuardState, p: Point) => Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - g.x, p.z - g.z) - g.yaw), Math.cos(Math.atan2(p.x - g.x, p.z - g.z) - g.yaw)));

describe("what the guard says, and when", () => {
  it("counts only the three challenges of the mission, not the lockers or the exit door", () => {
    expect(challengesSolved([])).toBe(0);
    expect(challengesSolved(["web", "wall"])).toBe(1);
    expect(challengesSolved(["web", "wall", "forensics"])).toBe(2);
    expect(challengesSolved(["web", "wall", "forensics", "network", "door"])).toBe(3);
  });

  it("says « Bien joué ! » after the first, « Excellent ! » after the second and brings a coffee after the third", () => {
    expect(guardReaction(0, 1)).toBe("first");
    expect(guardReaction(1, 2)).toBe("second");
    expect(guardReaction(2, 3)).toBe("serve");
    expect(guardReaction(1, 3)).toBe("serve");
    expect(GUARD_LINES.first).toBe("Bien joué !");
    expect(GUARD_LINES.second).toBe("Excellent !");
  });

  it("does not cheer what was solved before the visit, nothing new, or a new game", () => {
    expect(guardReaction(null, 2)).toBeNull();
    expect(guardReaction(2, 2)).toBeNull();
    expect(guardReaction(3, 0)).toBeNull();
  });

  it("speaks French with a non-breaking space before ! ? : ; and the « vous »", () => {
    for (const text of Object.values(GUARD_LINES)) {
      expect(text).not.toMatch(/ [!?:;]/);
      expect(text).not.toMatch(/\btu\b|\bton\b|\bta\b/);
    }
    expect(GUARD_LINES.greet).toMatch(/café/);
    expect(GUARD_LINES.greet).toMatch(/en-cas/);
    expect(guardLine("greet")).toMatchObject({ id: "garde:greet", kind: "guard" });
    expect(guardLine("greet").sentences.length).toBe(3);
  });
});

describe("the greeting", () => {
  it("gets up, turns to the visitor, waves as he says hello, talks while his voice is heard, then sits back", () => {
    const seated = newGuard();
    let g = assignTask(seated, "greet", { dt: DT, visitor: DOORWAY, using: false, reduced: false });
    expect(g.phase).toBe("rising");
    expect(g.cue).toBeNull(); // he says hello once he faces the visitor

    const up = runUntil(g, (s) => s.task?.kind === "greet" && s.task.step === "wave", { visitor: DOORWAY });
    expect(up.cues).toEqual(["greet"]);
    expect(facing(up.g, DOORWAY)).toBeLessThan(0.3);
    expect(up.time).toBeLessThan(0.9 + TASK_TIMES.turn + 0.1);
    expect(guardGaze(up.g)).toBe("visitor");

    // While the voice is heard, he keeps talking (and glances at the coffee corner as he names it).
    const talking = runUntil(up.g, (s) => s.taskT > 6 && s.task?.kind === "greet" && s.task.step === "talk", { visitor: DOORWAY, speaking: true });
    expect(talking.clips).toEqual(["wave", "talk"]);
    let glanced = false;
    g = talking.g;
    g = runUntil(g, (s) => s.task === null, { visitor: DOORWAY, speaking: false }, 30).g;
    expect(g.phase).toBe("sitting");
    const back = runUntil(g, (s) => s.phase === "seated", { visitor: DOORWAY });
    expect(back.g.x).toBeCloseTo(GUARD.seat.x);

    // The glance at the coffee corner, early in the talk.
    let probe = { ...talking.g, taskT: TASK_TIMES.glanceFrom + 0.1 };
    glanced = guardGaze(probe) === "coffee";
    expect(glanced).toBe(true);
    probe = { ...talking.g, taskT: TASK_TIMES.glanceTo + 0.1 };
    expect(guardGaze(probe)).toBe("visitor");
  });

  it("stands solid in the room while he greets", () => {
    const g = runUntil(assignTask(newGuard(), "greet", { dt: DT, visitor: DOORWAY, using: false, reduced: false }), (s) => s.phase === "stand", { visitor: DOORWAY }).g;
    expect(guardSolid(g)).toBe(true);
  });
});

describe("the word to start, once the visitor had their coffee and snack", () => {
  const COUNTER_FRONT: Point = { x: 8.2, z: -1.6 }; // where the visitor eats a snack

  it("turns to the visitor, says it while his voice is heard, then goes back to his routine", () => {
    const g = assignTask(newGuard(), "hack", { dt: DT, visitor: COUNTER_FRONT, using: false, reduced: false });
    expect(g.phase).toBe("rising");
    const said = runUntil(g, (s) => s.task?.kind === "talk" && s.task.step === "talk", { visitor: COUNTER_FRONT });
    expect(said.cues).toEqual(["hack"]);
    expect(facing(said.g, COUNTER_FRONT)).toBeLessThan(0.3);
    expect(guardClip(said.g, false)).toBe("talk");
    expect(guardGaze(said.g)).toBe("visitor");
    const talking = runUntil(said.g, (s) => s.taskT > 5, { visitor: COUNTER_FRONT, speaking: true });
    expect(talking.g.task?.kind).toBe("talk");
    const done = runUntil(talking.g, (s) => s.task?.kind !== "talk", { visitor: COUNTER_FRONT, speaking: false }, 30);
    expect(done.cues).toEqual([]);
  });

  it("says it from where he stands with reduced motion", () => {
    const g = assignTask(newGuard(), "hack", { dt: DT, visitor: COUNTER_FRONT, using: false, reduced: true });
    expect(g.cue).toBe("hack");
    expect(g.phase).toBe("seated");
    expect(runUntil(g, (s) => s.task === null, { visitor: COUNTER_FRONT, reduced: true, speaking: false }, 5).g.task).toBeNull();
  });

  it("does not interrupt a hand-over", () => {
    const serving = assignTask(newGuard(), "serve", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false });
    expect(assignTask(serving, "hack", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false })).toBe(serving);
  });
});

describe("the cheers", () => {
  const atCoffee = () => runUntil({ ...newGuard(), left: 0 }, (s) => s.phase === "coffee", { visitor: null }, 60).g;

  it("turns to the visitor and applauds with « Bien joué ! », then goes back to his routine", () => {
    let g = assignTask(atCoffee(), "first", { dt: DT, visitor: FORENSICS_FRONT, using: false, reduced: false });
    expect(g.phase).toBe("stand");
    const run = runUntil(g, (s) => s.task === null || s.task.kind === "home", { visitor: FORENSICS_FRONT });
    expect(run.cues).toEqual(["first"]);
    expect(run.clips).toContain("clap");
    g = run.g;
    expect(g.task === null || g.task.kind === "home").toBe(true);
  });

  it("applauds longer with « Excellent ! »", () => {
    const g = assignTask(atCoffee(), "second", { dt: DT, visitor: FORENSICS_FRONT, using: false, reduced: false });
    const run = runUntil(g, (s) => s.task?.kind !== "praise", { visitor: FORENSICS_FRONT });
    expect(run.cues).toEqual(["second"]);
    expect(run.clips).toContain("applaud");
  });
});

describe("the coffee he brings after the third challenge", () => {
  const offering = (visitor: Point) => {
    const g = assignTask(newGuard(), "serve", { dt: DT, visitor, using: false, reduced: false });
    expect(g.cue).toBe("serve");
    return runUntil(g, cupOffered, { visitor });
  };

  it("walks to the machine, fills a cup, brings it to the visitor and holds it out", () => {
    const run = offering(RACKS_FRONT);
    expect(cupOffered(run.g)).toBe(true);
    expect(run.cues).toEqual(["offer"]);
    expect(run.clips).toEqual(expect.arrayContaining(["walk", "hold"]));
    expect(Math.hypot(run.g.x - RACKS_FRONT.x, run.g.z - RACKS_FRONT.z)).toBeLessThanOrEqual(OFFER.near + 0.05);
    expect(guardReach(run.g)).toBe("offer");
    expect(guardClip(run.g, false)).toBe("hold");
    expect(facing(run.g, RACKS_FRONT)).toBeLessThan(0.6);
  });

  it("passes by the machine before coming to the visitor", () => {
    const g = assignTask(newGuard(), "serve", { dt: DT, visitor: FORENSICS_FRONT, using: false, reduced: false });
    const poured = runUntil(g, (s) => s.task?.kind === "serve" && s.task.step === "pour", { visitor: FORENSICS_FRONT });
    expect(Math.hypot(poured.g.x - POUR.x, poured.g.z - POUR.z)).toBeLessThan(0.05);
    const carried = runUntil(poured.g, (s) => s.carrying && s.phase === "route" && guardReach(s) === "carry", { visitor: FORENSICS_FRONT });
    expect(guardClip(carried.g, false)).toBe("walk");
    expect(runUntil(carried.g, cupOffered, { visitor: FORENSICS_FRONT }).g.carrying).toBe(true);
  });

  it("follows the visitor who walks off, and gives the cup only when it is held out", () => {
    let g = offering(RACKS_FRONT).g;
    expect(takeCup({ ...g, task: { kind: "serve", item: "cup", step: "toVisitor", told: true } })).toBeNull();
    const moved = runUntil(g, (s) => s.task?.kind === "serve" && s.task.step === "toVisitor", { visitor: FORENSICS_FRONT }, 2);
    expect(moved.g.phase).toBe("route");
    const again = runUntil(moved.g, cupOffered, { visitor: FORENSICS_FRONT });
    expect(again.cues).toEqual([]); // « Tenez… » only once
    g = takeCup(again.g)!;
    expect(g.cue).toBe("thanks");
    expect(g.carrying).toBe(false);
    expect(cupOffered(g)).toBe(false);
    expect(takeCup(g)).toBeNull();
    // Then back to his routine: his chair, the desk being free.
    const home = runUntil(g, (s) => s.phase === "seated", { visitor: FORENSICS_FRONT }, 90);
    expect(home.g.phase).toBe("seated");
    expect(home.g.task).toBeNull();
  });

  it("gives the same energy as a cup from the machine, counted as a cup", () => {
    const machine = pressCoffee({ ...newCoffee(), phase: "ready" });
    expect(drinkHandedCup(newCoffee())).toEqual(machine);
    expect(drinkHandedCup(newCoffee()).energy).toBe(ENERGY_PER_CUP);
    expect(drinkHandedCup({ ...newCoffee(), energy: 90, cups: 2 })).toMatchObject({ energy: ENERGY_MAX, cups: 3 });
  });

  it("goes round a visitor who stays in his way instead of waiting for ever", () => {
    // The visitor stands still on his way from the desk to the machine.
    const inTheWay: Point = { x: 3.4, z: -5.4 };
    const g = assignTask(newGuard(), "serve", { dt: DT, visitor: inTheWay, using: false, reduced: false });
    const poured = runUntil(g, (s) => s.task?.kind === "serve" && s.task.step === "pour", { visitor: inTheWay }, 40);
    expect(poured.g.task).toMatchObject({ kind: "serve", step: "pour" });
    const offered = runUntil(poured.g, cupOffered, { visitor: inTheWay }, 40);
    expect(cupOffered(offered.g)).toBe(true);
  });

  it("is not interrupted by a greeting or a cheer", () => {
    const g = assignTask(newGuard(), "serve", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false });
    expect(assignTask(g, "greet", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false })).toBe(g);
    expect(assignTask(g, "first", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false })).toBe(g);
  });
});

describe("the night-vision glasses he hands over once the exit door is open", () => {
  const ask = (g: GuardState, visitor: Point | null) => assignTask(g, "glasses", { dt: DT, visitor, using: false, reduced: false });

  it("takes them from his pocket, walks to the visitor without the machine and holds them out", () => {
    const g = ask(newGuard(), EXIT_FRONT);
    expect(g.cue).toBe("glasses");
    expect(carriedItem(g)).toBe("glasses");
    const run = runUntil(g, cupOffered, { visitor: EXIT_FRONT });
    expect(cupOffered(run.g)).toBe(true);
    expect(run.cues).toEqual(["glassesOffer"]);
    expect(Math.hypot(run.g.x - EXIT_FRONT.x, run.g.z - EXIT_FRONT.z)).toBeLessThanOrEqual(OFFER.near + 0.05);
    // Never by the coffee machine.
    expect(Math.hypot(run.g.x - POUR.x, run.g.z - POUR.z)).toBeGreaterThan(1);
    const thanked = takeCup(run.g)!;
    expect(thanked.cue).toBe("glassesThanks");
    expect(carriedItem(thanked)).toBeNull();
  });

  it("replaces a coffee not taken yet, and nothing interrupts them", () => {
    const serving = assignTask(newGuard(), "serve", { dt: DT, visitor: RACKS_FRONT, using: false, reduced: false });
    const g = ask(serving, EXIT_FRONT);
    expect(g.task).toMatchObject({ kind: "serve", item: "glasses" });
    for (const request of ["greet", "first", "serve", "glasses"] as const) {
      expect(assignTask(g, request, { dt: DT, visitor: EXIT_FRONT, using: false, reduced: false })).toBe(g);
    }
  });

  it("holds them out beside the exit door with reduced motion", () => {
    expect(standable(DOOR_SPOT)).toBe(true);
    const g = assignTask(newGuard(), "glasses", { dt: DT, visitor: EXIT_FRONT, using: false, reduced: true });
    expect(g.cue).toBe("glassesOffer");
    expect({ x: g.x, z: g.z }).toEqual({ x: DOOR_SPOT.x, z: DOOR_SPOT.z });
    expect(cupOffered(g)).toBe(true);
    expect(takeCup(g)!.cue).toBe("glassesThanks");
  });
});

describe("with reduced motion", () => {
  const input = { dt: DT, using: false, reduced: true } as const;

  it("greets from his chair: he looks at the visitor and speaks, without getting up", () => {
    let g = assignTask(newGuard(), "greet", { ...input, visitor: DOORWAY });
    expect(g.cue).toBe("greet");
    expect(g.phase).toBe("seated");
    expect(guardGaze(g)).toBe("visitor");
    g = runUntil(g, (s) => s.task === null, { ...input, visitor: DOORWAY, speaking: false }, 5).g;
    expect(g.task).toBeNull();
    expect(g.phase).toBe("seated");
  });

  it("holds the coffee out from the coffee corner instead of walking", () => {
    const g = assignTask(newGuard(), "serve", { ...input, visitor: RACKS_FRONT });
    expect(g.cue).toBe("serveStill");
    expect({ x: g.x, z: g.z }).toEqual({ x: COFFEE_SPOT.x, z: COFFEE_SPOT.z });
    const later = runUntil(g, () => false, { ...input, visitor: RACKS_FRONT }, 3).g;
    expect({ x: later.x, z: later.z }).toEqual({ x: COFFEE_SPOT.x, z: COFFEE_SPOT.z });
    expect(cupOffered(later)).toBe(true);
    const thanked = runUntil(takeCup(later)!, (s) => s.task === null, { ...input, visitor: RACKS_FRONT }, 5).g;
    expect(thanked.task).toBeNull();
    expect(thanked.carrying).toBe(false);
  });
});
