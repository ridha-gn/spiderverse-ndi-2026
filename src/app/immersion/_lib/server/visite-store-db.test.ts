import { beforeEach, describe, expect, it, vi } from "vitest";

/** A failed query, as drizzle-orm reports it: its message repeats the parameters, the driver's error is its cause. */
class FailedQuery extends Error {
  constructor(params: string[], code: string) {
    super(`Failed query: insert into visit_presence …
params: ${params.join(",")}`);
    this.cause = Object.assign(new Error("relation does not exist"), { code });
  }
}

const execute = vi.fn();
vi.mock("@/db", () => ({ getDb: () => ({ execute }) }));

const { databasePresence, hashToken } = await import("./visite-store");

const NOW = new Date("2026-12-07T12:00:00Z");
const TOKEN = "0123456789abcdef0123456789abcdef";
const pose = { area: "rotonde", x: 1, y: 0, z: 2, yaw: 0.5, walking: true, running: false, sliding: false, light: "uv" as const };

/** The text and the parameters of every statement sent. */
function sent(): { text: string; params: unknown[] }[] {
  return execute.mock.calls.map(([query]) => {
    const chunks = (query as { queryChunks: unknown[] }).queryChunks;
    const text = chunks.map((c) => (c && typeof c === "object" && "value" in c ? (c as { value: string[] }).value.join("") : "$")).join("");
    const params = chunks.filter((c) => !(c && typeof c === "object" && "value" in c));
    return { text, params };
  });
}

describe("presence in the database", () => {
  beforeEach(() => execute.mockReset());

  it("never creates or changes a table: the migration is applied by hand", async () => {
    execute.mockResolvedValue({ rows: [{ seat: 0 }] });
    await databasePresence().create("Léa", TOKEN, NOW);
    for (const { text } of sent()) expect(text.toLowerCase()).not.toMatch(/create table|alter table|drop table/);
  });

  it("stores the token's hash, never the token", async () => {
    execute.mockResolvedValue({ rows: [{ seat: 0 }] });
    await databasePresence().create("Léa", TOKEN, NOW);
    const params = sent().flatMap((s) => s.params);
    expect(params).toContain(hashToken(TOKEN));
    expect(params).not.toContain(TOKEN);
  });

  it("reads the others in the same statement as the update, and says when the seat is gone", async () => {
    execute.mockResolvedValue({ rows: [] });
    expect(await databasePresence().update("K7QP", TOKEN, pose, NOW)).toEqual({ ok: false, reason: "gone" });
    execute.mockResolvedValue({
      rows: [{ me: 1, seat: 0, name: "Léa", area: "rotonde", x: 3, y: 0, z: 1, yaw: 0.2, flags: 1, age: "250" }],
    });
    const update = await databasePresence().update("K7QP", TOKEN, pose, NOW);
    expect(update).toEqual({
      ok: true,
      seat: 1,
      companions: [{ seat: 0, name: "Léa", area: "rotonde", x: 3, y: 0, z: 1, yaw: 0.2, walking: true, running: false, sliding: false, light: "off", age: 250 }],
    });
    execute.mockResolvedValue({ rows: [{ me: 1, seat: null, name: null, area: null, x: null, y: null, z: null, yaw: null, flags: null, age: null }] });
    expect(await databasePresence().update("K7QP", TOKEN, pose, NOW)).toEqual({ ok: true, seat: 1, companions: [] });
  });
});

describe("presence in the database, when a query fails", () => {
  beforeEach(() => {
    execute.mockReset();
    execute.mockRejectedValue(new FailedQuery(["K7QP", "Léa", hashToken(TOKEN)], "42P01"));
  });

  it("fails without the first name, the code or the token in what reaches the logs", async () => {
    const error = (await databasePresence().join("K7QP", "Léa", TOKEN, NOW).catch((e: unknown) => e)) as Error;
    expect(error.message).toBe("visit_presence.join failed (42P01)");
    expect(`${error.message}${error.stack}`).not.toMatch(/K7QP|Léa/);
  });
});
