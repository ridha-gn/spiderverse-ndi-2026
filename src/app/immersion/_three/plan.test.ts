import { describe, expect, it } from "vitest";
import { STEP_UP, canStepOnto, newBody, stepBody } from "./motion";
import {
  DOOR_W,
  LANE,
  MINI_SCALE,
  PLAYER_RADIUS,
  PODIUM,
  PORTAL,
  R,
  ROOM_D,
  ROOM_W,
  STAIR_FOOT,
  STAIR_WALLS,
  doorAngle,
  podiumConstrain,
  podiumHeight,
  roomCentre,
  roomSlots,
} from "./plan";

/** Walks in a straight line like the engine does: move, balustrade, refuse walls, follow the floor. */
function walk(from: { x: number; z: number }, direction: { x: number; z: number }, metres: number, speed = 2.8) {
  const dt = 1 / 60;
  const p = { ...from };
  const body = newBody(podiumHeight(p.x, p.z));
  let highest = body.y;
  let biggestRise = 0;
  for (let done = 0; done < metres; done += speed * dt) {
    const before = { ...p };
    p.x += direction.x * speed * dt;
    p.z += direction.z * speed * dt;
    podiumConstrain(p);
    if (!canStepOnto(body, podiumHeight(p.x, p.z))) Object.assign(p, before);
    const was = body.y;
    stepBody(body, podiumHeight(p.x, p.z), dt);
    biggestRise = Math.max(biggestRise, body.y - was);
    highest = Math.max(highest, body.y);
  }
  return { ...p, y: body.y, highest, biggestRise };
}

describe("the podium (a platform reached by one flight of stairs)", () => {
  it("is flat on the floor, flat on top, and stepped in between", () => {
    expect(podiumHeight(0, 9)).toBe(0);
    expect(podiumHeight(7, 0)).toBe(0);
    expect(podiumHeight(0, 0)).toBe(PODIUM.height);
    expect(podiumHeight(-2, -2)).toBe(PODIUM.height);
    expect(podiumHeight(0, STAIR_FOOT + 0.01)).toBe(0);
    expect(podiumHeight(0, STAIR_FOOT - 0.01)).toBeCloseTo(PODIUM.rise, 6);
    expect(podiumHeight(0, PODIUM.radius + 0.01)).toBeCloseTo(PODIUM.height - PODIUM.rise, 6);
    expect(PODIUM.steps * PODIUM.rise).toBeCloseTo(PODIUM.height, 6);
  });

  it("has steps that never rise more than the visitor can climb", () => {
    let last = 0;
    for (let z = STAIR_FOOT + 0.5; z > 0; z -= 0.01) {
      const height = podiumHeight(0.3, z);
      expect(height).toBeGreaterThanOrEqual(last);
      expect(height - last).toBeLessThanOrEqual(STEP_UP);
      last = height;
    }
    expect(last).toBe(PODIUM.height);
  });

  it("is climbed by walking up the stairs, at a walk and at a run", () => {
    for (const speed of [2.8, 5.6, 7]) {
      const end = walk({ x: 0, z: 9.4 }, { x: 0, z: -1 }, 6.5, speed);
      expect(end.y).toBe(PODIUM.height);
      expect(end.z).toBeLessThan(PODIUM.radius);
      expect(end.biggestRise).toBeLessThanOrEqual(PODIUM.rise * 2 + 1e-9);
    }
  });

  it("is walked down again by the same stairs", () => {
    const end = walk({ x: 0, z: 2.5 }, { x: 0, z: 1 }, 6);
    expect(end.y).toBe(0);
    expect(end.z).toBeGreaterThan(STAIR_FOOT);
  });

  it("cannot be entered or left through the balustrade", () => {
    // From the floor, towards the centre, from every side but the stairs.
    for (const angle of [0, Math.PI / 3, Math.PI, -Math.PI / 2, -2.2, 2.6]) {
      const direction = { x: -Math.cos(angle), z: -Math.sin(angle) };
      const end = walk({ x: Math.cos(angle) * 8, z: Math.sin(angle) * 8 }, direction, 8);
      expect(end.y).toBe(0);
      expect(Math.hypot(end.x, end.z)).toBeGreaterThan(PODIUM.radius + PLAYER_RADIUS);
    }
    // From the platform, outwards, in every direction but the stairs.
    for (const angle of [0, Math.PI, -Math.PI / 2, -2.2, 2.6]) {
      const end = walk({ x: Math.cos(angle) * 2, z: Math.sin(angle) * 2 }, { x: Math.cos(angle), z: Math.sin(angle) }, 6);
      expect(end.y).toBe(PODIUM.height);
      expect(Math.hypot(end.x, end.z)).toBeLessThan(PODIUM.rail - PLAYER_RADIUS);
    }
  });

  it("has side walls along the whole flight, wide enough apart to walk between", () => {
    for (const wall of STAIR_WALLS) {
      expect(wall.z1).toBeGreaterThan(STAIR_FOOT);
      expect(Math.hypot(Math.min(Math.abs(wall.x0), Math.abs(wall.x1)), wall.z0)).toBeLessThan(PODIUM.rail - PODIUM.railHalf - PLAYER_RADIUS + 0.05);
    }
    expect(PODIUM.stairHalf * 2 - PLAYER_RADIUS * 2).toBeGreaterThan(2);
  });

  it("leaves room to walk around the portal", () => {
    expect(PODIUM.rail - PODIUM.railHalf - PLAYER_RADIUS - (PORTAL.solid + PLAYER_RADIUS)).toBeGreaterThan(1.2);
  });
});

describe("falling (when the floor drops by more than a step)", () => {
  it("follows a step down without a fall", () => {
    const body = newBody(0.33);
    expect(stepBody(body, 0.165, 1 / 60)).toBe(0);
    expect(body).toEqual({ y: 0.165, vy: 0, grounded: true });
  });

  it("falls from a height, speeds up, and lands once", () => {
    const body = newBody(1.32);
    const impacts: number[] = [];
    let airborne = 0;
    for (let i = 0; i < 120; i += 1) {
      const impact = stepBody(body, 0, 1 / 60);
      if (!body.grounded) airborne += 1;
      if (impact > 0) impacts.push(impact);
    }
    expect(airborne).toBeGreaterThan(10);
    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toBeGreaterThan(5);
    expect(body).toEqual({ y: 0, vy: 0, grounded: true });
  });

  it("treats a rise taller than a step as a wall", () => {
    const body = newBody(0);
    expect(canStepOnto(body, 0.165)).toBe(true);
    expect(canStepOnto(body, PODIUM.height)).toBe(false);
    stepBody(body, PODIUM.height, 1 / 60);
    expect(body.y).toBe(0);
  });
});

describe("the plan shared by the building and its miniature", () => {
  it("puts the first door straight ahead and spreads the others evenly", () => {
    expect(doorAngle(0, 5)).toBeCloseTo(-Math.PI / 2, 6);
    expect(doorAngle(1, 5) - doorAngle(0, 5)).toBeCloseTo((Math.PI * 2) / 5, 6);
  });

  it("keeps the rooms apart around the rotunda", () => {
    const count = 5;
    const near = R + LANE;
    // Two neighbouring rooms are closest at their inner corners.
    const corner = (index: number, side: number) => {
      const angle = doorAngle(index, count);
      return { x: Math.cos(angle) * near - Math.sin(angle) * side * (ROOM_W / 2), z: Math.sin(angle) * near + Math.cos(angle) * side * (ROOM_W / 2) };
    };
    const a = corner(0, 1);
    const b = corner(1, -1);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
    expect(DOOR_W).toBeLessThan(ROOM_W);
  });

  it("fits the whole miniature inside the portal's ring", () => {
    expect((R + LANE + ROOM_D) * MINI_SCALE).toBeLessThan(PORTAL.ring - 0.1);
    const centre = roomCentre(doorAngle(0, 5));
    expect(centre.x).toBeCloseTo(0, 6);
    expect(centre.z).toBeCloseTo(-(R + LANE + ROOM_D / 2), 6);
  });

  it("places real exhibits along the walls and souvenirs at the far end, all inside the room", () => {
    const exhibits = [
      { id: "b", kind: "reel" as const, year: 2015 },
      { id: "a", kind: "reel" as const, year: 2008 },
      { id: "c", kind: "reel" as const, year: 2020 },
      { id: "f1", kind: "futur" as const, year: 2031 },
      { id: "f2", kind: "futur" as const, year: 2040 },
    ];
    const slots = roomSlots(exhibits);
    expect(slots.map((s) => s.exhibit.id)).toEqual(["a", "b", "c", "f1", "f2"]);
    expect(slots[0].x).toBeLessThan(0);
    expect(slots[1].x).toBeGreaterThan(0);
    expect(slots[3].z).toBe(slots[4].z);
    expect(slots[3].x).toBe(-slots[4].x);
    for (const slot of slots) {
      expect(Math.abs(slot.x)).toBeLessThan(ROOM_W / 2 - 0.5);
      expect(slot.z).toBeLessThan(0);
      expect(slot.z).toBeGreaterThan(-ROOM_D + 0.5);
    }
  });
});
