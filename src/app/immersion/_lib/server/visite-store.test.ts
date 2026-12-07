import { describe, expect, it } from "vitest";
import { START_POSE, VISIT_TIMES, newSeatToken, type Pose } from "../visite";
import { hashToken, memoryPresence } from "./visite-store";

const t0 = new Date("2026-12-07T12:00:00Z");
const at = (ms: number) => new Date(t0.getTime() + ms);
const walk: Pose = { area: "rotonde", x: 2, y: 0, z: -1, yaw: 1, walking: true, running: false, sliding: false, light: "white" };

describe("presence in memory", () => {
  it("creates a visit, lets friends join, and shows each the others", async () => {
    const store = memoryPresence(() => "K7QP");
    const [a, b] = [newSeatToken(), newSeatToken()];
    expect(await store.create("Léa", a, t0)).toEqual({ ok: true, code: "K7QP", seat: 0 });
    expect(await store.status("K7QP", t0)).toEqual({ ok: true, count: 1 });
    expect(await store.join("K7QP", "Sami", b, at(1000))).toEqual({ ok: true, code: "K7QP", seat: 1 });

    const seen = await store.update("K7QP", a, walk, at(2000));
    expect(seen).toEqual({ ok: true, seat: 0, companions: [{ ...START_POSE, seat: 1, name: "Sami", age: 1000 }] });
    const back = await store.update("K7QP", b, START_POSE, at(2500));
    expect(back).toEqual({ ok: true, seat: 1, companions: [{ ...walk, seat: 0, name: "Léa", age: 500 }] });
  });

  it("refuses an unknown code, a full visit and an expired one", async () => {
    const store = memoryPresence(() => "ABCD");
    expect(await store.join("ZZZZ", "Léa", newSeatToken(), t0)).toEqual({ ok: false, reason: "unknown" });
    await store.create("Un", newSeatToken(), t0);
    for (const name of ["Deux", "Trois", "Quatre"]) expect((await store.join("ABCD", name, newSeatToken(), t0)).ok).toBe(true);
    expect(await store.join("ABCD", "Cinq", newSeatToken(), t0)).toEqual({ ok: false, reason: "full" });
    expect(await store.status("ABCD", t0)).toEqual({ ok: false, reason: "full" });
    expect(await store.join("ABCD", "Cinq", newSeatToken(), at(VISIT_TIMES.visit + 1))).toEqual({ ok: false, reason: "expired" });
  });

  it("gives a seat gone quiet for a minute to someone else; its old token is then gone", async () => {
    const store = memoryPresence(() => "ABCD");
    const [a, b, c, d, e] = [0, 1, 2, 3, 4].map(() => newSeatToken());
    await store.create("Un", a, t0);
    for (const [token, name] of [[b, "Deux"], [c, "Trois"], [d, "Quatre"]]) await store.join("ABCD", name, token, t0);
    const later = at(VISIT_TIMES.seat + 1000);
    for (const token of [a, b, d]) await store.update("ABCD", token, walk, later);
    expect(await store.join("ABCD", "Cinq", e, later)).toEqual({ ok: true, code: "ABCD", seat: 2 });
    expect(await store.update("ABCD", c, walk, later)).toEqual({ ok: false, reason: "gone" });
  });

  it("does not send visitors gone quiet for a minute", async () => {
    const store = memoryPresence(() => "ABCD");
    const [a, b] = [newSeatToken(), newSeatToken()];
    await store.create("Un", a, t0);
    await store.join("ABCD", "Deux", b, t0);
    const update = await store.update("ABCD", a, walk, at(VISIT_TIMES.seat + 1));
    expect(update.ok && update.companions).toEqual([]);
  });

  it("deletes a visitor who leaves, and every row an hour after its last update", async () => {
    const store = memoryPresence(() => "ABCD");
    const [a, b] = [newSeatToken(), newSeatToken()];
    await store.create("Un", a, t0);
    await store.join("ABCD", "Deux", b, t0);
    expect(await store.leave("ABCD", b)).toBe(true);
    expect(await store.leave("ABCD", b)).toBe(false);
    expect(await store.update("ABCD", b, walk, t0)).toEqual({ ok: false, reason: "gone" });
    expect(await store.status("ABCD", at(VISIT_TIMES.retention + 1))).toEqual({ ok: false, reason: "unknown" });
  });

  it("a token is never kept as such", () => {
    const token = newSeatToken();
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toContain(token);
  });
});
