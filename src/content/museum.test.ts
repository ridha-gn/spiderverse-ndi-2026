import { describe, expect, it } from "vitest";
import { EXHIBITS, QUESTIONS, ROOMS, allSouvenirs, exhibitsOf, nextRoom, openRooms, questionFor } from "./museum";
import { sources } from "./sources";

// These tests protect the content rules of docs/MUSEUM_SPEC.md. If one fails
// after you edited museum.ts or sources.ts, the message says what to fix.

const words = (text: string) => text.trim().split(/\s+/).length;

describe("sources", () => {
  it.each(Object.entries(sources))("%s has a title, a publisher and an https link", (_id, source) => {
    expect(source.title.length).toBeGreaterThan(5);
    expect(source.publisher.length).toBeGreaterThan(1);
    expect(source.url).toMatch(/^https:\/\//);
  });

  it("every source is used by at least one exhibit (remove unused ones)", () => {
    const used = new Set<string>(EXHIBITS.map((e) => e.source));
    for (const id of Object.keys(sources)) expect(used.has(id), `source "${id}" is not used`).toBe(true);
  });
});

describe("exhibits", () => {
  it("have unique ids", () => {
    const ids = EXHIBITS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(EXHIBITS.map((e) => [e.id, e] as const))("%s respects the rules", (_id, e) => {
    expect(ROOMS.some((r) => r.slug === e.room), "unknown room").toBe(true);
    expect(e.source in sources, `source "${e.source}" is missing from sources.ts`).toBe(true);
    expect(e.title.length).toBeGreaterThan(3);
    expect(words(e.cartel), "cartel should be 25 to 70 words").toBeGreaterThanOrEqual(25);
    expect(words(e.cartel), "cartel should be 25 to 70 words").toBeLessThanOrEqual(70);
    if (e.story) expect(words(e.story), "story is 120 words max").toBeLessThanOrEqual(120);
    expect(e.cartel + (e.story ?? "")).not.toMatch(/TODO/);

    if (e.kind === "reel") {
      expect(e.year, "real exhibits are 2006–2026").toBeGreaterThanOrEqual(2006);
      expect(e.year, "real exhibits are 2006–2026").toBeLessThanOrEqual(2026);
      expect(e.seed, "only future exhibits have a seed").toBeUndefined();
    } else {
      expect(e.year, "future exhibits are 2027–2046").toBeGreaterThanOrEqual(2027);
      expect(e.year, "future exhibits are 2027–2046").toBeLessThanOrEqual(2046);
      expect(e.seed?.length ?? 0, "a future exhibit needs its real seed").toBeGreaterThan(20);
      // Imagined text must read as imagined: conditional mood or an explicit frame.
      expect(e.cartel, "say clearly that it is imagined").toMatch(/futur que nous avons aperçu|imagin/i);
      expect(questionFor(e.id), "every future exhibit needs a question that restores it").toBeDefined();
    }
  });
});

describe("questions", () => {
  it.each(QUESTIONS.map((q) => [q.id, q] as const))("%s is consistent", (_id, q) => {
    const futur = EXHIBITS.find((e) => e.id === q.restores);
    const reel = EXHIBITS.find((e) => e.id === q.about);
    expect(futur?.kind, "restores must be a future exhibit").toBe("futur");
    expect(reel?.kind, "about must be a real exhibit").toBe("reel");
    expect(reel?.room, "question and souvenir must be in the same room").toBe(futur?.room);
    expect(q.options.length).toBeGreaterThanOrEqual(2);
    expect(q.options.filter((o) => o.correct), "exactly one correct answer").toHaveLength(1);
    for (const o of q.options) expect(o.feedback.length, "every option needs feedback").toBeGreaterThan(5);
    expect(new Set(q.options.map((o) => o.label)).size).toBe(q.options.length);
    expect(q.link.length).toBeGreaterThan(20);
  });

  it("each future exhibit is restored by exactly one question", () => {
    const restored = QUESTIONS.map((q) => q.restores);
    expect(new Set(restored).size).toBe(restored.length);
  });
});

describe("visit", () => {
  it("has at least one open room, and open rooms mix real and future exhibits", () => {
    expect(openRooms().length).toBeGreaterThan(0);
    for (const room of openRooms()) {
      expect(exhibitsOf(room.slug, "reel").length, `${room.name}: real exhibits`).toBeGreaterThanOrEqual(3);
      expect(exhibitsOf(room.slug, "futur").length, `${room.name}: souvenirs`).toBeGreaterThanOrEqual(1);
    }
  });

  it("orders exhibits by year and chains rooms", () => {
    const years = exhibitsOf("espace").map((e) => e.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    const rooms = openRooms();
    expect(nextRoom(rooms[rooms.length - 1].slug)).toBeNull();
    expect(allSouvenirs().every((e) => e.kind === "futur")).toBe(true);
  });
});
