import { describe, expect, it } from "vitest";
import { GUARD_LINES } from "../_lib/guard-lines";
import { ARROW_SPOTS } from "./snack-arrows";
import { GATE_NOTES, closeGate, gateArrows, gateBlocks, gateNote, newSnackGate, takeGateItem } from "./snack-gate";
import { SOC_COLLIDERS } from "./soc-layout";
import type { Target } from "./world";

const lock = (name: string): Target => ({ kind: "verrou", lock: name, name, verb: "Examiner" });
const WEB = lock("web");
const COFFEE = lock("decor-coffee");
const SNACKS = lock("decor-snacks");
const POSTER = lock("decor-poster");
const OUT: Target = { kind: "exit", name: "La Galerie haute" };

describe("the coffee and the snack before the challenges", () => {
  it("leaves the room free until the guard has said it", () => {
    const g = newSnackGate();
    expect(gateBlocks(g, WEB)).toBe(false);
    expect(gateArrows(g)).toEqual({ coffee: false, snack: false });
  });

  it("then holds back every object but the coffee corner and the ways out, with an arrow over each item", () => {
    const g = closeGate(newSnackGate());
    expect(g.phase).toBe("closed");
    for (const t of [WEB, POSTER, lock("door"), lock("locker-3")]) expect(gateBlocks(g, t)).toBe(true);
    for (const t of [COFFEE, SNACKS, lock("guard-cup"), OUT]) expect(gateBlocks(g, t)).toBe(false);
    expect(gateArrows(g)).toEqual({ coffee: true, snack: true });
    expect(gateNote(g)).toBe("both");
  });

  it("takes each arrow away with its item, and opens once both are taken, once", () => {
    const closed = closeGate(newSnackGate());
    const coffee = takeGateItem(closed, "coffee");
    expect(coffee.opened).toBe(false);
    expect(gateArrows(coffee.gate)).toEqual({ coffee: false, snack: true });
    expect(gateNote(coffee.gate)).toBe("snack");
    expect(gateBlocks(coffee.gate, WEB)).toBe(true);
    const both = takeGateItem(coffee.gate, "snack");
    expect(both.opened).toBe(true);
    expect(both.gate.phase).toBe("open");
    expect(gateBlocks(both.gate, WEB)).toBe(false);
    expect(gateArrows(both.gate)).toEqual({ coffee: false, snack: false });
    // A second snack, or the guard's greeting again, changes nothing.
    expect(takeGateItem(both.gate, "snack").opened).toBe(false);
    expect(closeGate(both.gate)).toBe(both.gate);
  });

  it("is already open when both were taken before the guard said it", () => {
    const g = takeGateItem(takeGateItem(newSnackGate(), "snack").gate, "coffee");
    expect(g.opened).toBe(false);
    expect(closeGate(g.gate).phase).toBe("open");
  });

  it("speaks French with a non-breaking space before : ; ! ?, and the guard's word to start too", () => {
    for (const text of [...Object.values(GATE_NOTES), GUARD_LINES.hack]) expect(text).not.toMatch(/ [!?:;]/);
    expect(GUARD_LINES.hack).toMatch(/pirater/);
  });

  it("floats the arrows above the coffee corner's counter", () => {
    const corner = SOC_COLLIDERS.find((c) => c.x0 <= 9.35 && c.x1 >= 9.35 && c.z0 <= -1.3 && c.z1 >= -2.45);
    expect(corner).toBeDefined();
    for (const at of Object.values(ARROW_SPOTS)) {
      expect(at.x).toBeGreaterThanOrEqual(corner!.x0);
      expect(at.x).toBeLessThanOrEqual(corner!.x1);
      expect(at.z).toBeGreaterThanOrEqual(corner!.z0);
      expect(at.z).toBeLessThanOrEqual(corner!.z1);
      expect(at.y).toBeGreaterThan(1.2);
    }
  });
});
