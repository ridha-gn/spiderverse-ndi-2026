import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { AMBIENCES, VOICES, surfaceOf } from "./soundscape";

describe("museum soundscape", () => {
  it("gives the rotunda and every open room an atmosphere of its own", () => {
    for (const id of ["accueil", "rotonde", ...openRooms().map((room) => room.slug)]) {
      expect(AMBIENCES[id], id).toBeDefined();
      expect(AMBIENCES[id].layers.length, id).toBeGreaterThan(1);
    }
  });

  it("gives every exhibit a sound, and no sound to an exhibit that does not exist", () => {
    const ids = EXHIBITS.map((exhibit) => exhibit.id);
    for (const id of ids) expect(VOICES[id]?.length, id).toBeGreaterThan(0);
    for (const id of Object.keys(VOICES)) expect(ids, id).toContain(id);
  });

  it("never asks for a silent or an over-loud layer", () => {
    const layers = [...Object.values(AMBIENCES).flatMap((a) => a.layers), ...Object.values(VOICES).flat()];
    for (const layer of layers) {
      expect(layer.level).toBeGreaterThan(0);
      expect(layer.level).toBeLessThanOrEqual(1);
    }
  });

  it("uses marble where an area has no atmosphere", () => {
    expect(surfaceOf("rotonde")).toBe("marble");
    expect(surfaceOf("nowhere")).toBe("marble");
    expect(new Set(openRooms().map((room) => surfaceOf(room.slug))).size).toBeGreaterThan(1);
  });
});
