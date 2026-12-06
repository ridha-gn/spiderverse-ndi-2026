// "Logging never crashes the app itself" (LOGS_CHALLENGE_SPEC.md, Done when).
// These tests run with DATABASE_URL empty (see vitest.config.mts), i.e. as if
// the database were down, and throw every kind of bad input at the logger and
// the public endpoints.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as demoPost } from "@/app/api/logs/demo/route";
import { POST as logsPost } from "@/app/api/logs/route";
import { GET as healthGet } from "@/app/api/health/route";
import { TimeoutError, log, logError, logger, pruneLogs, withLogging, withTimeout } from "@/lib/logger";

let ipCounter = 0;
/** A fresh client IP per request, so rate limits only trigger where we want them. */
const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

function post(url: string, body: BodyInit | null, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    body,
    headers: { "content-type": "application/json", "x-forwarded-for": freshIp(), ...headers },
  });
}

const validPayload = { level: "error", component: "Test", message: "Boom", route: "/", sessionId: "s1" };

beforeEach(() => {
  // The logger mirrors everything to the console; keep test output readable.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("logger with the database down", () => {
  it("log(), logError() and logger.* resolve without throwing", async () => {
    await expect(log("error", "C", "m")).resolves.toBeUndefined();
    await expect(logError("C", new Error("x"))).resolves.toBeUndefined();
    await expect(logError("C", { weird: true })).resolves.toBeUndefined();
    await expect(logger.warn("C", "m", { a: 1 })).resolves.toBeUndefined();
    await expect(pruneLogs()).resolves.toBeUndefined();
  });

  it("still leaves a trace in the platform logs", async () => {
    await log("error", "Composant", "Message visible");
    expect(console.error).toHaveBeenCalledWith("[error] Composant: Message visible");
  });

  it("mirrors voluntary demo errors as info, never as error", async () => {
    await log("error", "Démo", "volontaire", null, { demo: true });
    expect(console.info).toHaveBeenCalledWith("[démo volontaire] [error] Démo: volontaire");
    expect(console.error).not.toHaveBeenCalledWith(expect.stringContaining("volontaire"));
  });

  it("copes with absurd input sizes and types", async () => {
    await expect(log("error", "C".repeat(10_000), "m".repeat(100_000), { big: "x".repeat(1e6) })).resolves.toBeUndefined();
    await expect(log("info", "", "")).resolves.toBeUndefined();
  });
});

describe("withLogging", () => {
  it("passes normal responses through untouched", async () => {
    const handler = withLogging("API /ok", async () => Response.json({ ok: true }, { status: 201 }));
    const res = await handler(new Request("https://x.test/api/ok"), {});
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("turns a crash into a clean French 500 with a request id, even with the DB down", async () => {
    const handler = withLogging("API /boom", async () => {
      throw new Error("kaboom");
    });
    const res = await handler(new Request("https://x.test/api/boom", { method: "POST" }), {});
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string; requestId: string };
    expect(body.error).toMatch(/enregistrée/);
    expect(body.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(body)).not.toContain("kaboom"); // no internals leaked
  });

  it("logs a refused request as a warning with the API's reason, and passes it through untouched", async () => {
    const handler = withLogging("API /refus", async () => Response.json({ error: "Demande illisible." }, { status: 400 }));
    const res = await handler(new Request("https://x.test/api/refus", { method: "POST" }), {});
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Demande illisible." });
    expect(console.warn).toHaveBeenCalledWith("[warning] API /refus: Requête refusée (400) : Demande illisible.");
  });

  it("logs an error answer (5xx) as an error, even without a JSON body", async () => {
    const handler = withLogging("API /panne", async () => new Response(null, { status: 503 }));
    expect((await handler(new Request("https://x.test/api/panne"), {})).status).toBe(503);
    expect(console.error).toHaveBeenCalledWith("[error] API /panne: Réponse en erreur (503)");
  });

  it("does not log the Cyber Escape portal's staged refusals", async () => {
    const handler = withLogging("Cyber Escape · Portail", async () => new Response("<h1>403</h1>", { status: 403 }));
    expect((await handler(new Request("https://x.test/escape/admin"), {})).status).toBe(403);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("survives a garbage breadcrumbs header", async () => {
    const handler = withLogging("API /boom", async () => {
      throw "string thrown";
    });
    const req = new Request("https://x.test/api/boom", { headers: { "x-breadcrumbs": "%%%not-uri%%%" } });
    expect((await handler(req, {})).status).toBe(500);
  });
});

describe("withTimeout", () => {
  it("rejects slow work with a French TimeoutError", async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 200));
    await expect(withTimeout(slow, 10, "la requête")).rejects.toBeInstanceOf(TimeoutError);
    await expect(withTimeout(new Promise((r) => setTimeout(r, 200)), 10, "la requête")).rejects.toThrow(/Délai dépassé/);
  });

  it("returns fast work unchanged", async () => {
    await expect(withTimeout(Promise.resolve(42), 1000, "x")).resolves.toBe(42);
  });
});

describe("POST /api/logs (public endpoint)", () => {
  it("accepts a valid browser report even when it cannot be stored", async () => {
    const res = await logsPost(post("https://x.test/api/logs", JSON.stringify(validPayload)));
    expect(res.status).toBe(204);
  });

  it.each([
    ["not JSON", "nope"],
    ["empty body", ""],
    ["JSON array", "[1,2]"],
    ["JSON string", '"x"'],
    ["null", "null"],
    ["missing component", JSON.stringify({ level: "error", message: "m" })],
    ["missing message", JSON.stringify({ level: "error", component: "c" })],
    ["blank message", JSON.stringify({ level: "error", component: "c", message: "   " })],
    ["unknown level", JSON.stringify({ ...validPayload, level: "fatal" })],
    ["level as number", JSON.stringify({ ...validPayload, level: 1 })],
  ])("rejects %s with 400", async (_name, body) => {
    const res = await logsPost(post("https://x.test/api/logs", body));
    expect(res.status).toBe(400);
  });

  it("rejects oversized bodies with 413 (declared or actual size)", async () => {
    const big = JSON.stringify({ ...validPayload, message: "x".repeat(20_000) });
    expect((await logsPost(post("https://x.test/api/logs", big))).status).toBe(413);
    const lying = post("https://x.test/api/logs", JSON.stringify(validPayload), { "content-length": "999999" });
    expect((await logsPost(lying)).status).toBe(413);
  });

  it("tolerates hostile optional fields", async () => {
    const res = await logsPost(
      post(
        "https://x.test/api/logs",
        JSON.stringify({
          ...validPayload,
          breadcrumbs: "drop table",
          context: [1, 2, 3],
          route: { $ne: 1 },
          sessionId: 12345,
          component: "<script>alert(1)</script>",
        }),
      ),
    );
    expect(res.status).toBe(204);
  });

  it("rate-limits one IP after 30 reports per minute", async () => {
    const ip = "203.0.113.7";
    const statuses: number[] = [];
    for (let i = 0; i < 35; i += 1) {
      const res = await logsPost(post("https://x.test/api/logs", JSON.stringify(validPayload), { "x-forwarded-for": ip }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 30).every((s) => s === 204)).toBe(true);
    expect(statuses.slice(30).every((s) => s === 429)).toBe(true);
  });
});

describe("POST /api/logs/demo (« Déclencher une erreur »)", () => {
  it("answers 202 when the voluntary error happened (here: DB unreachable)", async () => {
    const res = await demoPost(post("https://x.test/api/logs/demo", null));
    expect(res.status).toBe(202);
    expect(((await res.json()) as { triggered: boolean }).triggered).toBe(true);
  });

  it("rate-limits after 10 clicks per minute", async () => {
    const ip = "203.0.113.8";
    const statuses: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      statuses.push((await demoPost(post("https://x.test/api/logs/demo", null, { "x-forwarded-for": ip }))).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 202)).toBe(true);
    expect(statuses.slice(10).every((s) => s === 429)).toBe(true);
  });
});

describe("GET /api/health", () => {
  it("reports db:false with 503 instead of crashing when the DB is down", async () => {
    const res = await healthGet(new Request("https://x.test/api/health"));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: "error", db: false });
  });
});
