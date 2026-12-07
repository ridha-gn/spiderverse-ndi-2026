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

/** The text and the parameters of a statement (its nested fragments included). */
function flatten(query: unknown): { text: string; params: unknown[] } {
  const chunks = (query as { queryChunks: unknown[] }).queryChunks;
  let text = "";
  const params: unknown[] = [];
  for (const c of chunks) {
    if (c && typeof c === "object" && "value" in c) text += (c as { value: string[] }).value.join("");
    else if (c && typeof c === "object" && "queryChunks" in c) {
      const inner = flatten(c);
      text += inner.text;
      params.push(...inner.params);
    } else {
      text += "$";
      params.push(c);
    }
  }
  return { text, params };
}

// The store sweeps old rows once in a while, at random: never during these tests, which count the statements.
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.99);
});

/** The text and the parameters of every statement sent. */
const sent = () => execute.mock.calls.map(([query]) => flatten(query));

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
      game: true,
      signal: true,
    });
    execute.mockResolvedValue({ rows: [{ me: 1, seat: null, name: null, area: null, x: null, y: null, z: null, yaw: null, flags: null, age: null }] });
    expect(await databasePresence().update("K7QP", TOKEN, pose, NOW)).toEqual({ ok: true, seat: 1, companions: [], game: true, signal: true });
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

describe("the wall à deux in the database", () => {
  beforeEach(() => execute.mockReset());
  const game = { v: 1, phase: "invite" } as never;

  it("writes the game in the same statement and reads the others' fresh games", async () => {
    execute.mockResolvedValue({ rows: [{ me: 1, seat: 0, name: "Léa", area: "rotonde", x: 3, y: 0, z: 1, yaw: 0.2, flags: 1, age: "250", game: { v: 1 } }] });
    const update = await databasePresence().update("K7QP", TOKEN, pose, NOW, game);
    expect(update).toMatchObject({ ok: true, game: true, companions: [{ seat: 0, game: { v: 1 } }] });
    expect(execute).toHaveBeenCalledTimes(1);
    const [{ text, params }] = sent();
    expect(text).toMatch(/game = \$::jsonb/);
    expect(text).toMatch(/interval\(secs => \$\)\s+then p\.game/);
    expect(params).toContain(JSON.stringify(game));
  });

  it("drops a missing column (the newest first), and then stops asking for it", async () => {
    const store = databasePresence();
    const reply = { rows: [{ me: 1, seat: 0, name: "Léa", area: "rotonde", x: 3, y: 0, z: 1, yaw: 0.2, flags: 1, age: "250" }] };
    // Migration 0006 not applied: the signal goes, the game stays.
    execute.mockRejectedValueOnce(new FailedQuery(["K7QP"], "42703"));
    execute.mockResolvedValueOnce(reply);
    const first = await store.update("K7QP", TOKEN, pose, NOW, game);
    expect(first).toMatchObject({ ok: true, seat: 1, game: true, signal: false, companions: [{ seat: 0, x: 3 }] });
    expect(sent()[0].text).toMatch(/signal/);
    expect(sent()[1].text).not.toMatch(/signal/);
    expect(sent()[1].text).toMatch(/game/);
    // Migration 0005 not applied either: the game goes too.
    execute.mockRejectedValueOnce(new FailedQuery(["K7QP"], "42703"));
    execute.mockResolvedValue(reply);
    const second = await store.update("K7QP", TOKEN, pose, NOW, game);
    expect(second).toMatchObject({ ok: true, game: false, signal: false });
    expect(sent()[3].text).not.toMatch(/game|signal/);
    await store.update("K7QP", TOKEN, pose, NOW, game);
    expect(execute).toHaveBeenCalledTimes(5);
    expect(sent()[4].text).not.toMatch(/game|signal/);
  });
  it("passes each visitor the signal meant for their seat", async () => {
    const signal = { v: 1 as const, id: "zyxwvuts9876", to: { "1": { for: "abcdefgh1234", kind: "offer" as const, n: 0, sdp: "v=0" }, "2": { for: "abcdefgh9999", kind: "offer" as const, n: 0, sdp: "v=0" } }, said: [] };
    execute.mockResolvedValue({ rows: [{ me: 1, seat: 0, name: "Léa", area: "rotonde", x: 3, y: 0, z: 1, yaw: 0.2, flags: 1, age: "250", signal: JSON.stringify(signal) }] });
    const update = await databasePresence().update("K7QP", TOKEN, pose, NOW, null, signal);
    expect(update).toMatchObject({ ok: true, signal: true, companions: [{ seat: 0, signal: { id: "zyxwvuts9876", msg: { for: "abcdefgh1234" }, said: [] } }] });
    expect(sent()[0].params).toContain(JSON.stringify(signal));
  });
});
