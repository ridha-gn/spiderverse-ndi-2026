import { describe, expect, it } from "vitest";
import { HOSTESS_LINES, hostessLine } from "../_lib/hostess-lines";
import { sentences } from "../_lib/narration";
import { CASINO_SIZE, casinoLayout } from "../_lib/casino-layout";
import { HALL, TIMELINE, plinthSpots } from "./mur-hall-plan";
import { HOSTESS, HOSTESS_AT, HOSTESS_ROOMS, firstHostess, hostessCue, type HostessState } from "./hostess-plan";

const NBSP = " ";

describe("the hostesses of the games' rooms", () => {
  it("welcome the visitor, then have two more lines each, in French with a space before ! ? : ;", () => {
    for (const room of HOSTESS_ROOMS) {
      expect(Object.keys(HOSTESS_LINES[room])).toEqual(["greet", "howto", "tip"]);
      for (const text of Object.values(HOSTESS_LINES[room])) {
        expect(text).not.toMatch(/\S[!?:;]/u);
        expect(text).not.toMatch(/ [!?:;]/u); // the space is a non-breaking one
        expect(text).toMatch(new RegExp(`${NBSP}[!?:;]`, "u"));
      }
    }
    expect(HOSTESS_LINES.mur.greet).toMatch(/^Bonjour et bienvenue/);
    expect(HOSTESS_LINES.casino.greet).toMatch(/^Bonjour et bienvenue/);
    expect(HOSTESS_LINES.casino.greet).toContain("aucun argent réel");
  });

  it("never share a sentence: each one is recorded in its own voice", () => {
    const mur = Object.values(HOSTESS_LINES.mur).flatMap(sentences);
    const casino = Object.values(HOSTESS_LINES.casino).flatMap(sentences);
    expect(mur.filter((s) => casino.includes(s))).toEqual([]);
  });

  it("hand the narrator a line of their own kind", () => {
    expect(hostessLine("casino", "howto")).toEqual({ id: "hotesse:casino:howto", kind: "hostess", sentences: sentences(HOSTESS_LINES.casino.howto) });
  });

  it("stand by the way in, clear of the path of years, the plinths and the casino's tables", () => {
    const mur = HOSTESS_AT.mur;
    expect(Math.abs(mur.x)).toBeLessThan(HALL.w / 2 - 1);
    expect(Math.abs(mur.x) - HOSTESS.radius).toBeGreaterThan(TIMELINE_HALF + 0.6);
    for (const spot of plinthSpots()) expect(Math.hypot(spot.x - mur.x, spot.z - mur.z)).toBeGreaterThan(1.2);
    expect(mur.z).toBeGreaterThan(TIMELINE.far);

    const casino = HOSTESS_AT.casino;
    const layout = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
    for (const box of layout.footprints.map((f) => f.box)) {
      const dx = Math.max(box.x0 - casino.x, 0, casino.x - box.x1);
      const dz = Math.max(box.z0 - casino.z, 0, casino.z - box.z1);
      expect(Math.hypot(dx, dz)).toBeGreaterThan(HOSTESS.radius + 0.9);
    }
    // Both face the way in (+z) rather than the back of the room.
    for (const room of HOSTESS_ROOMS) expect(Math.cos(HOSTESS_AT[room].turn)).toBeGreaterThan(0.5);
  });
});

const TIMELINE_HALF = TIMELINE.w / 2;

describe("when a hostess speaks", () => {
  const far = { time: 0, distance: 6, speaking: false };
  const run = (steps: Partial<typeof far>[]) => {
    let state: HostessState = firstHostess();
    const said: (string | null)[] = [];
    for (const step of steps) {
      const cue = hostessCue(state, { ...far, ...step });
      state = cue.state;
      said.push(cue.line);
    }
    return said;
  };

  it("greets the visitor who comes in, once per visit of the museum", () => {
    expect(run([{ time: 1 }, { time: 60 }])).toEqual(["greet", null]);
  });

  it("says her next line when the visitor comes up to her, then the last one, then nothing more", () => {
    const near = HOSTESS.near - 0.5;
    const said = run([
      { time: 1 },
      { time: 5, distance: near }, // too soon after the greeting
      { time: 5 + HOSTESS.pause, distance: 5 },
      { time: 6 + HOSTESS.pause, distance: near },
      { time: 7 + HOSTESS.pause, distance: near }, // still there: not twice in a row
      { time: 8 + HOSTESS.pause, distance: 5 },
      { time: 9 + 2 * HOSTESS.pause, distance: near },
      { time: 10 + 2 * HOSTESS.pause, distance: 5 },
      { time: 11 + 3 * HOSTESS.pause, distance: near },
    ]);
    expect(said).toEqual(["greet", null, null, "howto", null, null, "tip", null, null]);
  });

  it("never talks over herself, and waits for her line to end", () => {
    expect(run([{ time: 1, speaking: true }, { time: 2 }])).toEqual([null, "greet"]);
    expect(run([{ time: 1 }, { time: 1 + HOSTESS.pause, distance: 1, speaking: true }])).toEqual(["greet", null]);
  });
});
