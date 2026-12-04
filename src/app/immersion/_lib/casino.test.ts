import { describe, expect, it } from "vitest";
import { openRooms } from "@/content/museum";
import { WHEEL, emptyView, novaView, sectorAt, sectorOf, spinDuration, spinEase, spinTarget, stopAngle } from "./casino";

const TAU = Math.PI * 2;

describe("the Roue des Connaissances", () => {
  it("has one sector for each open room of the museum", () => {
    expect(WHEEL.map((s) => s.room).sort()).toEqual(openRooms().map((r) => r.slug).sort());
    expect(new Set(WHEEL.map((s) => s.colour)).size).toBe(WHEEL.length);
  });

  it("stops on the room it is told, never another, from wherever it stands", () => {
    for (let i = 0; i < WHEEL.length; i += 1) {
      expect(sectorAt(stopAngle(i))).toBe(i);
      for (const from of [0, 0.3, 2.9, 17.4, -5]) {
        const to = spinTarget(from, i);
        expect(sectorAt(to)).toBe(i);
        expect(to).toBeGreaterThanOrEqual(from + 4 * TAU);
        expect(to).toBeLessThan(from + 5 * TAU);
      }
    }
    expect(sectorOf("planete")).toBe(2);
    expect(sectorOf("inconnue")).toBe(-1);
  });

  it("slows down to a stop, and does not turn at all with reduced motion", () => {
    expect(spinEase(0)).toBe(0);
    expect(spinEase(1)).toBe(1);
    expect(spinEase(2)).toBe(1);
    expect(spinEase(0.5)).toBeGreaterThan(0.5);
    expect(spinDuration(true)).toBe(0);
    expect(spinDuration(false)).toBeGreaterThan(1000);
  });
});

describe("what Nova shows in the room", () => {
  it("says nothing and points nowhere before the game is known", () => {
    expect(emptyView.nova).toEqual({ text: "", game: null });
  });

  it("points at the station of the game it recommends", () => {
    expect(novaView({ mood: "defi", text: "Un défi ?", game: "poker" })).toEqual({ text: "Un défi ?", game: "poker" });
    expect(novaView({ mood: "defi", text: "Les dés.", game: "des" }).game).toBe("des");
  });

  it("points at the wheel when it advises a kind of card, and nowhere otherwise", () => {
    expect(novaView({ mood: "conseil", text: "Les faits réels vous font hésiter." }).game).toBe("roue");
    expect(novaView({ mood: "accueil", text: "Bienvenue." }).game).toBe(null);
  });
});
