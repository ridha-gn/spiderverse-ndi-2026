import { beforeEach, describe, expect, it, vi } from "vitest";

// A failed query, as drizzle-orm reports it: its message repeats the query and its parameters (the visitor's
// name and ID), and the driver's own error is its cause.
class FailedQuery extends Error {
  constructor(params: string[]) {
    super(`Failed query: insert into visitors (code, name) values ($1, $2)\nparams: ${params.join(",")}`);
    this.cause = Object.assign(new Error("Connection terminated unexpectedly"), { code: "57P01" });
  }
}

const execute = vi.fn();
vi.mock("@/db", () => ({ getDb: () => ({ execute }) }));

const { databaseStore } = await import("./visitors-store");

const NOW = new Date("2026-12-05T18:00:00Z");
const SECRETS = ["V-7K4Q-2P9X", "Lina"];

/** Everything an error carries into the logs: its message, its stack and its cause. */
function logged(error: unknown): string {
  const e = error as Error & { cause?: unknown };
  return [e.message, e.stack, e.cause instanceof Error ? `${e.cause.message} ${e.cause.stack}` : String(e.cause ?? "")].join("\n");
}

describe("the visitor register, in the database, when a query fails", () => {
  beforeEach(() => {
    execute.mockReset();
    execute.mockRejectedValue(new FailedQuery(SECRETS));
  });

  it.each([
    ["create", () => databaseStore().create("Lina", NOW)],
    ["find", () => databaseStore().find("V-7K4Q-2P9X", NOW)],
    ["remove", () => databaseStore().remove("V-7K4Q-2P9X")],
    ["progress", () => databaseStore().progress("V-7K4Q-2P9X", { rooms: ["sante"], mvp: true }, NOW)],
  ])("%s fails without a name or a visitor ID in what reaches the logs", async (op, run) => {
    const error = await run().then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    const text = logged(error);
    for (const secret of SECRETS) expect(text).not.toContain(secret);
    // Still enough to tell what failed.
    expect((error as Error).message).toContain(`visitors.${op}`);
    expect((error as Error).message).toContain("57P01");
  });
});

describe("the visitor register, in the database, when it answers", () => {
  beforeEach(() => {
    execute.mockReset();
  });

  it("reads the rooms whether the driver gives an array or Postgres' text form, in visit order", async () => {
    for (const rooms of [["archives", "sante"], "{archives,sante}"]) {
      execute.mockResolvedValue({ rows: [{ code: "V-7K4Q-2P9X", name: "Lina", level: 3, rooms, mvp: true }] });
      expect(await databaseStore().progress("V-7K4Q-2P9X", { rooms: ["sante"], mvp: true }, NOW)).toEqual({
        code: "V-7K4Q-2P9X",
        name: "Lina",
        level: 3,
        rooms: ["sante", "archives"],
        mvp: true,
      });
    }
  });

  it("answers null for a visitor it does not know", async () => {
    execute.mockResolvedValue({ rows: [] });
    expect(await databaseStore().progress("V-2222-2222", { rooms: ["sante"], mvp: false }, NOW)).toBeNull();
  });
});
