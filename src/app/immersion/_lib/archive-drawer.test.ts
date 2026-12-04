import { describe, expect, it } from "vitest";
import { EXHIBITS } from "@/content/museum";
import { archiveDrawer, drawerSummary } from "./archive-drawer";

const room = EXHIBITS[0].room;
const inRoom = EXHIBITS.filter((e) => e.room === room);
const futurs = inRoom.filter((e) => e.kind === "futur");

describe("a drawer of the Mur de l’Oubli's archives", () => {
  it("holds every exhibit of its room and nothing else, in date order", () => {
    const cards = archiveDrawer(EXHIBITS, room, []);
    expect(cards.map((c) => c.exhibit.id).sort()).toEqual(inRoom.map((e) => e.id).sort());
    const years = cards.map((c) => c.exhibit.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it("keeps a souvenir du futur blank until it is saved; real successes are always readable", () => {
    expect(futurs.length).toBeGreaterThan(0);
    const before = archiveDrawer(EXHIBITS, room, []);
    expect(before.filter((c) => c.faded).map((c) => c.exhibit.id).sort()).toEqual(futurs.map((e) => e.id).sort());
    expect(before.filter((c) => c.exhibit.kind === "reel").every((c) => !c.faded)).toBe(true);
    const after = archiveDrawer(EXHIBITS, room, [futurs[0].id]);
    expect(after.find((c) => c.exhibit.id === futurs[0].id)?.faded).toBe(false);
  });

  it("is empty for a room that has no exhibits", () => {
    expect(archiveDrawer(EXHIBITS, "nowhere", [])).toEqual([]);
  });

  it("says in French how many cards it holds, with non-breaking spaces", () => {
    const cards = archiveDrawer(EXHIBITS, room, []);
    const blank = futurs.length;
    expect(drawerSummary(cards)).toBe(
      `${cards.length} fiches, dont ${blank} effacée${blank > 1 ? "s" : ""} à sauver.`,
    );
    expect(drawerSummary(archiveDrawer(EXHIBITS, room, futurs.map((e) => e.id)))).toBe(`${cards.length} fiches, toutes lisibles.`);
  });
});
