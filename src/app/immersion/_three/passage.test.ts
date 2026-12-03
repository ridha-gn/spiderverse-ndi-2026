import { describe, expect, it } from "vitest";
import { STEP_UP } from "./motion";
import {
  CLUES,
  CORRIDOR,
  CORRIDORS,
  DEAD_ENDS,
  DOOR_FRONT,
  HAND_HEIGHT,
  JUNCTIONS,
  MAZE_RECTS,
  NODES,
  PASSAGE,
  PASSAGE_DEPTH,
  ROUTE,
  STAIRS_FOOT,
  STAIRS_RECT,
  STRIDE,
  corridorRect,
  inPassage,
  keepInPassage,
  mazeWalls,
  passageCeiling,
  passageGloom,
  passageGround,
  type NodeId,
} from "./passage";
import { PLAYER_RADIUS, ROOM_D, ROOM_W } from "./plan";

/** The nearest place the room itself allows (its four walls, without the entrance). */
const inRoom = (x: number, z: number) => ({
  x: Math.min(ROOM_W / 2 - PLAYER_RADIUS, Math.max(-ROOM_W / 2 + PLAYER_RADIUS, x)),
  z: Math.min(-PLAYER_RADIUS - 0.2, Math.max(-ROOM_D + PLAYER_RADIUS, z)),
});
/** Tries to stand at a point, as the room does: the passage first, the room otherwise. */
function stand(x: number, z: number, panelOpen: boolean, doorOpen: boolean) {
  const p = { x, z };
  const room = inRoom(x, z);
  const kept = keepInPassage(p, room, panelOpen, doorOpen);
  return kept ? { ...p, passage: true } : { ...room, passage: false };
}
/** Walks from one point to another in small steps, as the engine does, and says where the visitor ends up. */
function walk(from: { x: number; z: number }, to: { x: number; z: number }, doorOpen = false) {
  let at = { ...from };
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05);
  for (let i = 1; i <= steps; i += 1) {
    const goal = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
    // Each frame the visitor tries to move towards the goal from where they really are.
    const dx = goal.x - at.x;
    const dz = goal.z - at.z;
    const length = Math.hypot(dx, dz);
    const move = Math.min(length, 0.06);
    const next = stand(at.x + (length ? (dx / length) * move : 0), at.z + (length ? (dz / length) * move : 0), true, doorOpen);
    at = { x: next.x, z: next.z };
  }
  return at;
}

const middle = (PASSAGE.gap.z0 + PASSAGE.gap.z1) / 2;
const axis = (PASSAGE.well.x0 + PASSAGE.well.x1) / 2;
const floor = -PASSAGE_DEPTH;
const inside = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, margin = 0) =>
  x >= r.x0 + margin && x <= r.x1 - margin && z >= r.z0 + margin && z <= r.z1 - margin;
const neighbours = (id: NodeId) => CORRIDORS.filter((c) => c.includes(id)).map((c) => (c[0] === id ? c[1] : c[0]));
const direction = (a: NodeId, b: NodeId) => {
  const dx = NODES[b].x - NODES[a].x;
  const dz = NODES[b].z - NODES[a].z;
  const length = Math.hypot(dx, dz);
  return { x: dx / length, z: dz / length };
};
/** The part of a dead-end corridor past its junction: nothing of the route lies there. */
function deadEndArea(end: NodeId) {
  const junction = neighbours(end)[0];
  const rect = corridorRect([junction, end]);
  const go = direction(junction, end);
  const skip = CORRIDOR / 2 + 0.05;
  if (go.x > 0) rect.x0 = NODES[junction].x + skip;
  if (go.x < 0) rect.x1 = NODES[junction].x - skip;
  if (go.z > 0) rect.z0 = NODES[junction].z + skip;
  if (go.z < 0) rect.z1 = NODES[junction].z - skip;
  return rect;
}

describe("the hidden way down: the floor", () => {
  it("is the room's own floor everywhere in the room, even beside the opening", () => {
    expect(passageGround(0, -10)).toBe(0);
    expect(passageGround(-6.6, middle)).toBe(0);
    expect(passageGround(-6.6, -10)).toBe(0);
  });

  it("is level on the landing, then goes down one step at a time to the corridor", () => {
    expect(passageGround(axis, middle)).toBe(0);
    let last = 0;
    for (let z = PASSAGE.gap.z1 + 0.01; z < STAIRS_FOOT + 1; z += 0.05) {
      const ground = passageGround(axis, z);
      expect(last - ground).toBeGreaterThanOrEqual(0);
      expect(last - ground).toBeLessThanOrEqual(STEP_UP); // never a drop the visitor would fall from
      last = ground;
    }
    expect(last).toBeCloseTo(-PASSAGE_DEPTH, 5);
  });

  it("is flat at the bottom everywhere in the maze, whatever z is", () => {
    for (const rect of MAZE_RECTS) {
      for (const [x, z] of [[rect.x0 + 0.1, rect.z0 + 0.1], [rect.x1 - 0.1, rect.z1 - 0.1], [(rect.x0 + rect.x1) / 2, (rect.z0 + rect.z1) / 2]]) {
        expect(passageGround(x, z)).toBeCloseTo(floor, 5);
      }
    }
  });

  it("never lies under the room", () => {
    for (const rect of [...MAZE_RECTS, STAIRS_RECT]) expect(rect.x1).toBeLessThanOrEqual(PASSAGE.wall - PASSAGE.thick);
  });

  it("has a ceiling the visitor can stand under at every point", () => {
    expect(passageCeiling(0, -10)).toBeNull();
    expect(passageCeiling(-6.9, middle)).toBe(PASSAGE.gap.h);
    for (let z = PASSAGE.gap.z0; z < -7; z += 0.25) {
      expect((passageCeiling(axis, z) ?? 0) - passageGround(axis, z)).toBeCloseTo(PASSAGE.height, 5);
    }
    expect((passageCeiling(NODES.third.x, NODES.third.z) ?? 0) - floor).toBeCloseTo(PASSAGE.height, 5);
  });

  it("gets darker on the way down", () => {
    expect(passageGloom(0, -10)).toBe(0);
    expect(passageGloom(axis, middle)).toBeCloseTo(0.35, 5);
    expect(passageGloom(NODES.third.x, NODES.third.z)).toBeCloseTo(1, 5);
  });
});

describe("the maze", () => {
  it("is small: a few corridors, all within about 13 metres", () => {
    expect(JUNCTIONS).toHaveLength(3);
    expect(DEAD_ENDS.length).toBeLessThanOrEqual(4);
    const xs = MAZE_RECTS.flatMap((r) => [r.x0, r.x1]);
    const zs = MAZE_RECTS.flatMap((r) => [r.z0, r.z1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(14);
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(14);
  });

  it("leads from the foot of the stairs to the armoured door, corridor after corridor", () => {
    expect(ROUTE[0]).toBe("foot");
    expect(ROUTE[ROUTE.length - 1]).toBe("door");
    for (let i = 1; i < ROUTE.length; i += 1) expect(neighbours(ROUTE[i - 1])).toContain(ROUTE[i]);
    // The corridors are straight: one coordinate is shared by the two ends.
    for (const [a, b] of CORRIDORS) expect(NODES[a].x === NODES[b].x || NODES[a].z === NODES[b].z).toBe(true);
  });

  it("turns at every junction: walking straight on always ends in a dead end", () => {
    for (let i = 1; i < ROUTE.length - 1; i += 1) {
      const came = direction(ROUTE[i - 1], ROUTE[i]);
      let at = ROUTE[i];
      // Keep going in the same direction for as long as a corridor allows it.
      for (;;) {
        const next = neighbours(at).find((n) => {
          const d = direction(at, n);
          return Math.abs(d.x - came.x) < 1e-6 && Math.abs(d.z - came.z) < 1e-6;
        });
        if (!next) break;
        at = next;
      }
      expect(DEAD_ENDS, `straight on from ${ROUTE[i]}`).toContain(at);
      const go = direction(ROUTE[i], ROUTE[i + 1]);
      expect(Math.abs(go.x * came.x + go.z * came.z), `the route turns at ${ROUTE[i]}`).toBeLessThan(1e-6);
    }
  });

  it("offers a choice at every junction", () => {
    for (const junction of JUNCTIONS) expect(neighbours(junction).length).toBeGreaterThanOrEqual(3);
    for (const end of DEAD_ENDS) expect(neighbours(end)).toHaveLength(1);
  });

  it("has walls all around: from inside any corridor, a wall stands at every side that leads nowhere", () => {
    const walls = mazeWalls();
    // The end of each dead end is closed.
    for (const end of DEAD_ENDS) {
      const go = direction(neighbours(end)[0], end);
      const x = NODES[end].x + go.x * CORRIDOR * 0.5;
      const z = NODES[end].z + go.z * CORRIDOR * 0.5;
      const closed = walls.some((w) => Math.min(w.x0, w.x1) - 1e-3 <= x && x <= Math.max(w.x0, w.x1) + 1e-3 && Math.min(w.z0, w.z1) - 1e-3 <= z && z <= Math.max(w.z0, w.z1) + 1e-3);
      expect(closed, end).toBe(true);
    }
    // No wall across a junction's openings, and none between the stairs and the first corridor.
    for (const [a, b] of CORRIDORS) {
      const p = NODES[a];
      const q = NODES[b];
      for (let t = 0.05; t < 0.96; t += 0.05) {
        const x = p.x + (q.x - p.x) * t;
        const z = p.z + (q.z - p.z) * t;
        for (const w of walls) {
          const onX = w.x0 === w.x1 && Math.abs(x - w.x0) < 0.02 && z > Math.min(w.z0, w.z1) && z < Math.max(w.z0, w.z1);
          const onZ = w.z0 === w.z1 && Math.abs(z - w.z0) < 0.02 && x > Math.min(w.x0, w.x1) && x < Math.max(w.x0, w.x1);
          expect(onX || onZ, `a wall across ${a}–${b}`).toBe(false);
        }
      }
    }
    // Two pieces of wall are never drawn on the same spot.
    for (let i = 0; i < walls.length; i += 1) {
      for (let j = i + 1; j < walls.length; j += 1) {
        const a = walls[i];
        const b = walls[j];
        if (a.nx !== b.nx || a.nz !== b.nz) continue;
        if (a.x0 === a.x1 && a.x0 === b.x0 && b.x0 === b.x1) expect(Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)).toBeLessThan(0.01);
        if (a.z0 === a.z1 && a.z0 === b.z0 && b.z0 === b.z1) expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)).toBeLessThan(0.01);
      }
    }
  });
});

describe("the hidden way down: where the visitor may stand", () => {
  it("is a wall while the panel is shut", () => {
    const pushed = stand(-6.9, middle, false, false);
    expect(pushed.passage).toBe(false);
    expect(pushed.x).toBeCloseTo(-ROOM_W / 2 + PLAYER_RADIUS, 5);
    expect(inPassage(pushed.x)).toBe(false);
  });

  it("lets the visitor through once the panel is open, but only at the opening", () => {
    const through = stand(-6.9, middle, true, false);
    expect(through.passage).toBe(true);
    expect(through.x).toBeCloseTo(-6.9, 5);
    expect(inPassage(through.x)).toBe(true);
    expect(stand(-6.9, -10, true, false).passage).toBe(false);
    expect(stand(-6.9, PASSAGE.gap.z1 + 0.5, true, false).passage).toBe(false);
  });

  it("does not change anything for a visitor who stays in the room", () => {
    for (const [x, z] of [[0, -3], [-6.5, middle], [6, -22], [-3, -19.9], [-6.5, -8]] as const) {
      const p = stand(x, z, true, true);
      expect(p.passage).toBe(false);
      expect([p.x, p.z]).toEqual([x, z]);
    }
  });

  it("keeps the visitor between the walls of the stairs and of the corridors", () => {
    const left = stand(PASSAGE.well.x0 - 0.3, -16, true, false);
    const right = stand(PASSAGE.well.x1 + 0.1, -16, true, false);
    expect(left.passage && right.passage).toBe(true);
    expect(left.x).toBeCloseTo(PASSAGE.well.x0 + PLAYER_RADIUS, 5);
    expect(right.x).toBeCloseTo(PASSAGE.well.x1 - PLAYER_RADIUS, 5);
    // In the corridor that runs west, against its north wall.
    const north = stand(-11, -9.65 + 0.3, true, false);
    expect(north.z).toBeCloseTo(-9.65 - PLAYER_RADIUS, 5);
  });

  it("walks down the stairs and along the right way to the door, turning at each junction", () => {
    let at = { x: axis, z: middle };
    const goals = [{ x: axis, z: STAIRS_FOOT + 0.5 }, ...ROUTE.slice(1).map((id) => NODES[id])];
    for (const goal of goals) at = walk(at, goal);
    // Stopped by the locked door's frame.
    expect(at.x).toBeCloseTo(DOOR_FRONT, 2);
    expect(at.z).toBeCloseTo(PASSAGE.door.z, 2);
  });

  it("lets the visitor walk into each dead end and back out to its junction", () => {
    for (const end of DEAD_ENDS) {
      const junction = neighbours(end)[0];
      const there = walk(NODES[junction], NODES[end]);
      expect(Math.hypot(there.x - NODES[end].x, there.z - NODES[end].z), `into ${end}`).toBeLessThan(0.5);
      const back = walk(there, NODES[junction]);
      expect(Math.hypot(back.x - NODES[junction].x, back.z - NODES[junction].z), `back from ${end}`).toBeLessThan(0.05);
    }
  });

  it("can never cut through a wall between two corridors", () => {
    // From the dead end heading straight on from the stairs, towards the parallel one: the wall stops the visitor.
    const blocked = walk(NODES.ahead, NODES.north);
    expect(blocked.x).toBeGreaterThan(PASSAGE.well.x0);
  });

  it("stops in front of the door while it is locked, and goes through once it is open", () => {
    const { door } = PASSAGE;
    const locked = stand(door.x - 0.5, door.z, true, false);
    expect(locked.x).toBeGreaterThanOrEqual(DOOR_FRONT - 0.001);
    const open = stand(door.x - 0.5, door.z, true, true);
    expect(open.x).toBeCloseTo(door.x - 0.5, 5);
    // Not through the door's frame: one step forward from beside the opening goes nowhere.
    const beside = stand(DOOR_FRONT - 0.09, door.z + CORRIDOR / 2 - PLAYER_RADIUS, true, true);
    expect(beside.x).toBeCloseTo(DOOR_FRONT, 5);
    // And no further than the threshold allows.
    expect(stand(door.x - PASSAGE.beyond - 0.09, door.z, true, true).x).toBeCloseTo(door.x - PASSAGE.beyond, 5);
  });
});

describe("the fluorescent clues", () => {
  const feet = CLUES.filter((c) => c.kind === "foot");
  const hands = CLUES.filter((c) => c.kind === "hand");
  const arrows = CLUES.filter((c) => c.kind === "arrow");
  const corridors = [...MAZE_RECTS, STAIRS_RECT];

  it("puts one footprint on every step, left and right in turn, toes pointing down the stairs", () => {
    const onStairs = feet.filter((c) => c.at.x > PASSAGE.well.x0 && c.at.z < STAIRS_FOOT);
    expect(onStairs).toHaveLength(PASSAGE.step.count);
    onStairs.forEach((clue, index) => {
      const k = index + 1;
      expect(clue.at.y).toBeCloseTo(-k * PASSAGE.step.rise + 0.01, 5);
      expect(clue.up.z).toBeGreaterThan(0.99);
      if (index > 0) expect(clue.mirror).not.toBe(onStairs[index - 1].mirror);
    });
  });

  it("are all inside a corridor, on its floor or at a sensible height on its walls", () => {
    for (const clue of CLUES) {
      expect(corridors.some((r) => inside(r, clue.at.x, clue.at.z, -0.02)), `${clue.kind} at ${clue.at.x}, ${clue.at.z}`).toBe(true);
      const ground = passageGround(clue.at.x + clue.normal.x * 0.05, clue.at.z + clue.normal.z * 0.05);
      if (clue.normal.y === 1) expect(clue.at.y - ground).toBeCloseTo(0.01, 3);
      else {
        expect(clue.at.y - ground).toBeGreaterThan(HAND_HEIGHT - 0.25);
        expect(clue.at.y - ground).toBeLessThan(HAND_HEIGHT + 0.25);
      }
    }
  });

  it("puts every handprint flat on a wall, facing into its corridor", () => {
    const walls = mazeWalls();
    const stairWalls = [PASSAGE.well.x0, PASSAGE.well.x1];
    for (const clue of hands) {
      const onStairs = clue.at.z < STAIRS_FOOT && stairWalls.some((x) => Math.abs(clue.at.x - clue.normal.x * 0.006 - x) < 1e-6);
      const onMaze = walls.some((w) => {
        const x = clue.at.x - clue.normal.x * 0.006;
        const z = clue.at.z - clue.normal.z * 0.006;
        const along = w.x0 === w.x1 ? Math.abs(x - w.x0) < 1e-6 && z >= Math.min(w.z0, w.z1) && z <= Math.max(w.z0, w.z1) : Math.abs(z - w.z0) < 1e-6 && x >= Math.min(w.x0, w.x1) && x <= Math.max(w.x0, w.x1);
        return along && w.nx === clue.normal.x && w.nz === clue.normal.z;
      });
      const onDoor = Math.abs(clue.at.x - (PASSAGE.door.x + PASSAGE.door.frame / 2 + 0.006)) < 1e-6;
      expect(onStairs || onMaze || onDoor, `hand at ${clue.at.x}, ${clue.at.z}`).toBe(true);
    }
  });

  it("leaves the dead ends dark: no clue in them", () => {
    for (const end of DEAD_ENDS) {
      const area = deadEndArea(end);
      for (const clue of CLUES) expect(inside(area, clue.at.x, clue.at.z), `${clue.kind} in ${end}`).toBe(false);
    }
  });

  it("shows the right way at every junction: footprints into it, a handprint at its mouth, an arrow where it turns", () => {
    for (let i = 1; i < ROUTE.length - 1; i += 1) {
      const here = NODES[ROUTE[i]];
      const go = direction(ROUTE[i], ROUTE[i + 1]);
      const branch = corridorRect([ROUTE[i], ROUTE[i + 1]]);
      const into = (c: (typeof CLUES)[number]) => {
        const along = (c.at.x - here.x) * go.x + (c.at.z - here.z) * go.z;
        return inside(branch, c.at.x, c.at.z, -0.02) && along > CORRIDOR / 2 && along < CORRIDOR / 2 + 2.5;
      };
      const leading = feet.filter(into);
      expect(leading.length, `footprints after ${ROUTE[i]}`).toBeGreaterThanOrEqual(2);
      for (const clue of leading) expect(clue.up.x * go.x + clue.up.z * go.z).toBeGreaterThan(0.99);
      expect(hands.filter(into).length, `handprint after ${ROUTE[i]}`).toBe(1);
      const arrow = arrows.find((c) => Math.hypot(c.at.x - here.x, c.at.z - here.z) < 0.5);
      expect(arrow, `arrow at ${ROUTE[i]}`).toBeDefined();
      expect((arrow?.up.x ?? 0) * go.x + (arrow?.up.z ?? 0) * go.z).toBeGreaterThan(0.99);
    }
  });

  it("spaces the footprints naturally along the route", () => {
    const route = feet.filter((c) => c.at.z >= STAIRS_FOOT || c.at.x < PASSAGE.well.x0);
    for (let i = 1; i < route.length; i += 1) {
      const gap = Math.hypot(route[i].at.x - route[i - 1].at.x, route[i].at.z - route[i - 1].at.z);
      expect(gap).toBeGreaterThan(0.3);
      expect(gap).toBeLessThan(STRIDE + 0.35);
      expect(route[i].mirror).not.toBe(route[i - 1].mirror);
    }
  });

  it("ends at the door: a last handprint beside it, a seal on the floor in front of it", () => {
    const seal = CLUES.find((c) => c.kind === "seal");
    expect(seal).toBeDefined();
    expect(Math.hypot((seal?.at.x ?? 0) - PASSAGE.door.x, (seal?.at.z ?? 0) - PASSAGE.door.z)).toBeLessThan(1.2);
    const last = hands[hands.length - 1];
    expect(Math.hypot(last.at.x - PASSAGE.door.x, last.at.z - PASSAGE.door.z)).toBeLessThan(1.5);
    // Nothing past the door.
    for (const clue of CLUES) expect(clue.at.x).toBeGreaterThan(PASSAGE.door.x);
  });
});
