import { describe, expect, it } from "vitest";
import { RETENTION_MONTHS, memoryStore, visitorStore } from "./visitors-store";

const NOW = new Date("2026-12-05T18:00:00Z");
const monthsLater = (months: number) => new Date(Date.UTC(2026, 11 + months, 5, 18));

describe("the visitor register, in memory", () => {
  it("creates a visitor at level 1 with a fresh visitor ID", async () => {
    const store = memoryStore();
    const visitor = await store.create("Lina", NOW);
    expect(visitor).toEqual({ code: expect.stringMatching(/^V-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/), name: "Lina", level: 1 });
  });

  it("finds a visitor by their ID, and nobody else", async () => {
    const store = memoryStore();
    const visitor = await store.create("Lina", NOW);
    expect(await store.find(visitor.code, NOW)).toEqual(visitor);
    expect(await store.find("V-2222-2222", NOW)).toBeNull();
  });

  it("deletes a visitor once", async () => {
    const store = memoryStore();
    const visitor = await store.create("Lina", NOW);
    expect(await store.remove(visitor.code)).toBe(true);
    expect(await store.find(visitor.code, NOW)).toBeNull();
    expect(await store.remove(visitor.code)).toBe(false);
  });

  it("forgets a visitor not seen for 12 months, and a visit starts the 12 months again", async () => {
    expect(RETENTION_MONTHS).toBe(12);
    const store = memoryStore();
    const kept = await store.create("Lina", NOW);
    const gone = await store.create("Noé", NOW);
    expect(await store.find(kept.code, monthsLater(11))).toEqual(kept);
    expect(await store.find(kept.code, monthsLater(22))).toEqual(kept);
    expect(await store.find(gone.code, monthsLater(13))).toBeNull();
  });

  it("draws again when a visitor ID is already taken, and gives up after five draws", async () => {
    const codes = ["V-AAAA-AAAA", "V-AAAA-AAAA", "V-BBBB-BBBB"];
    const store = memoryStore(() => codes.shift() ?? "V-AAAA-AAAA");
    expect((await store.create("Lina", NOW)).code).toBe("V-AAAA-AAAA");
    expect((await store.create("Noé", NOW)).code).toBe("V-BBBB-BBBB");
    await expect(store.create("Sam", NOW)).rejects.toThrow();
  });

  it("is the store used outside production", () => {
    expect(visitorStore()).toBe(visitorStore());
  });
});
