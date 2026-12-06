import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { AMBIENCES, MACHINES, MUR_PLAY_SOUND, SOC_RACKS_VOICE, VOICES, surfaceOf } from "./soundscape";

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
    const layers = [...Object.values(AMBIENCES).flatMap((a) => a.layers), ...Object.values(VOICES).flat(), ...Object.values(MACHINES).flat()];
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

  it("gives the security room of the Cyber Escape its own machine-room atmosphere", () => {
    const room = AMBIENCES["galerie-archives"];
    expect(room).toBeDefined();
    expect(room.surface).toBe("metal");
    expect(room.layers.length).toBeGreaterThan(1);
  });

  it("fills the hall of the Mur de l’Oubli with a slow song that echoes", () => {
    const hall = AMBIENCES["galerie-mur"];
    expect(hall.echo).toBeGreaterThanOrEqual(0.5);
    expect(hall.layers.map((layer) => layer.kind)).toContain("song");
  });

  it("lets the hall's song step back while the wall is played: the wall rings the tune itself", () => {
    const hall = AMBIENCES["galerie-mur"];
    const playing = AMBIENCES[MUR_PLAY_SOUND];
    expect(playing).toBeDefined();
    expect(playing.layers.map((layer) => layer.kind)).not.toContain("song");
    expect(playing.layers).toEqual(hall.layers.filter((layer) => layer.kind !== "song"));
    expect({ ...playing, layers: [] }).toEqual({ ...hall, layers: [] });
  });

  it("plays a quiet song in the reception hall, softer than the Mur de l’Oubli's", () => {
    const song = AMBIENCES.accueil.layers.find((layer) => layer.kind === "song");
    const mur = AMBIENCES["galerie-mur"].layers.find((layer) => layer.kind === "song");
    expect(song).toBeDefined();
    expect(song!.level).toBeLessThan(mur!.level);
  });

  it("makes the server racks hum and blow, as a sound placed where they stand", () => {
    const racks = MACHINES[SOC_RACKS_VOICE];
    expect(racks.map((layer) => layer.kind)).toEqual(expect.arrayContaining(["hum", "air", "ticks"]));
    // A machine is not an exhibit: it never takes the name of one.
    expect(VOICES[SOC_RACKS_VOICE]).toBeUndefined();
  });
});
