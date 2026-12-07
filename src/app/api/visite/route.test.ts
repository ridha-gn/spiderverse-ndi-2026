import { afterEach, describe, expect, it } from "vitest";
import { POST as create } from "./route";
import { POST as status } from "./statut/route";
import { POST as join } from "./rejoindre/route";
import { POST as presence } from "./presence/route";
import { POST as leave } from "./quitter/route";

type Reply = { now?: number; duo?: boolean; direct?: boolean; code?: string; seat?: number; token?: string; count?: number; max?: number; companions?: { name: string; seat: number; x: number; game?: unknown; signal?: unknown }[]; error?: string; reason?: string };
type Handler = (request: Request, context: undefined) => Promise<Response> | Response;

const holder = globalThis as typeof globalThis & { __presenceStore?: unknown };
const flat = (text = "") => text.replace(/ /g, " ");
const walk = { area: "rotonde", x: 3, y: 0, z: -2, yaw: 0.4, walking: true, running: false, sliding: false, light: "off" };

let caller = 0;
const nextIp = () => `10.9.0.${(caller += 1)}`;

async function call(handler: Handler, body: unknown, options: { ip?: string; headers?: Record<string, string> } = {}) {
  const response = await handler(
    new Request("https://spiderverse-ndi.xyz/api/visite", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": options.ip ?? nextIp(), ...options.headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    undefined,
  );
  const text = await response.text();
  return { status: response.status, reply: (text ? JSON.parse(text) : {}) as Reply };
}

afterEach(() => {
  delete holder.__presenceStore;
  delete process.env.MUR_A_DEUX;
});

describe("API /visite", () => {
  it("creates a visit, lets a friend join by its code, and each sees the other", async () => {
    const created = await call(create, { name: " Léa " });
    expect(created.status).toBe(201);
    expect(created.reply).toEqual({ code: expect.stringMatching(/^[2-9A-HJ-NP-Z]{4}$/), seat: 0, token: expect.stringMatching(/^[0-9a-f]{32}$/) });
    const code = created.reply.code!;

    expect(await call(status, { code: code.toLowerCase() })).toEqual({ status: 200, reply: { code, count: 1, max: 4 } });
    const joined = await call(join, { code, name: "Sami" });
    expect(joined.status).toBe(201);
    expect(joined.reply.seat).toBe(1);

    expect((await call(presence, { code, token: created.reply.token, pose: walk })).status).toBe(200);
    const seen = await call(presence, { code, token: joined.reply.token, pose: { ...walk, x: 0 } });
    expect(seen.status).toBe(200);
    expect(seen.reply.companions).toEqual([expect.objectContaining({ seat: 0, name: "Léa", x: 3, area: "rotonde" })]);

    expect((await call(leave, { code, token: joined.reply.token })).status).toBe(204);
    const gone = await call(presence, { code, token: joined.reply.token, pose: walk });
    expect(gone.status).toBe(410);
    expect(gone.reply.reason).toBe("gone");
  });

  it("explains an unknown code and a full visit in French", async () => {
    const unknown = await call(status, { code: "ZZZZ" });
    expect(unknown.status).toBe(404);
    expect(flat(unknown.reply.error)).toContain("Ce code de visite est inconnu.");
    const { reply } = await call(create, { name: "Un" });
    for (const name of ["Deux", "Trois", "Quatre"]) expect((await call(join, { code: reply.code, name })).status).toBe(201);
    const full = await call(join, { code: reply.code, name: "Cinq" });
    expect(full.status).toBe(409);
    expect(full.reply.reason).toBe("full");
  });

  it("refuses a bad code, a bad name, a bad token and a bad pose", async () => {
    expect((await call(status, { code: "K0" })).status).toBe(400);
    expect((await call(create, { name: "<script>" })).status).toBe(400);
    const { reply } = await call(create, { name: "Léa" });
    expect((await call(presence, { code: reply.code, token: "nope", pose: walk })).status).toBe(400);
    expect((await call(presence, { code: reply.code, token: reply.token, pose: { ...walk, x: "far" } })).status).toBe(400);
    expect((await call(presence, { code: reply.code, token: reply.token, pose: walk }, { headers: { "content-type": "text/plain" } })).status).toBe(415);
  });

  it("refuses requests from another site", async () => {
    const foreign = await call(create, { name: "Léa" }, { headers: { "sec-fetch-site": "cross-site" } });
    expect(foreign.status).toBe(403);
    const origin = await call(status, { code: "K7QP" }, { headers: { origin: "https://evil.example" } });
    expect(origin.status).toBe(403);
  });

  it("limits how often one address creates visits", async () => {
    const ip = "10.9.9.9";
    const answers = [];
    for (let i = 0; i < 8; i += 1) answers.push((await call(create, { name: "Léa" }, { ip })).status);
    expect(answers.slice(0, 6).every((s) => s === 201)).toBe(true);
    expect(answers.at(-1)).toBe(429);
  });

  it("limits the updates of one seat", async () => {
    const { reply } = await call(create, { name: "Léa" });
    let last = 0;
    for (let i = 0; i < 905; i += 1) last = (await call(presence, { code: reply.code, token: reply.token, pose: walk }, { ip: `10.8.${i % 200}.1` })).status;
    expect(last).toBe(429);
  });
});

const game = {
  v: 1,
  header: { match: "a1b2c3d4e5f6", host: 0, guest: 1, slow: false, startAt: 0 },
  phase: "invite",
  paddle: { x: 400, w: 120 },
  balls: [],
  facts: [],
  pauses: [],
  slow: false,
};

describe("API /visite/presence and the wall à deux", () => {
  async function pair() {
    const lea = (await call(create, { name: "Léa" })).reply;
    const sami = (await call(join, { code: lea.code, name: "Sami" })).reply;
    return { code: lea.code!, lea: lea.token!, sami: sami.token! };
  }

  it("passes the game to the partner, with the server's time", async () => {
    const { code, lea, sami } = await pair();
    const sent = await call(presence, { code, token: lea, pose: walk, game });
    expect(sent.status).toBe(200);
    expect(sent.reply.duo).toBe(true);
    expect(sent.reply.now).toBeGreaterThan(Date.now() - 5000);
    const seen = await call(presence, { code, token: sami, pose: walk });
    expect(seen.reply.companions?.[0].game).toEqual(game);
  });

  it("refuses a malformed game or one over 8 KB", async () => {
    const { code, lea } = await pair();
    const big = { ...game, facts: Array.from({ length: 270 }, () => ["h", "planete-01", 123456, 0, 0]) };
    expect(JSON.stringify(big).length).toBeGreaterThan(8192);
    for (const bad of [[], { ...game, phase: "triche" }, { ...game, paddle: { x: "NaN", w: 1 } }, big]) {
      const answer = await call(presence, { code, token: lea, pose: walk, game: bad });
      expect(answer.status).toBe(400);
    }
    expect((await call(presence, { code, token: lea, pose: walk, game: "x".repeat(10_000) })).status).toBe(400);
    expect((await call(presence, { code, token: lea, pose: walk, game: "x".repeat(50_000) })).status).toBe(413);
  });

  it("passes the direct link's signal to the seat it is for, and refuses a malformed one", async () => {
    const { code, lea, sami } = await pair();
    const signal = { v: 1, id: "zyxwvuts9876", to: { "1": { for: "abcdefgh1234", kind: "offer", n: 0, sdp: "v=0" } }, said: [{ id: "a1", t: 5, text: "Salut !" }] };
    const sent = await call(presence, { code, token: lea, pose: walk, signal });
    expect(sent.status).toBe(200);
    expect(sent.reply.direct).toBe(true);
    const seen = await call(presence, { code, token: sami, pose: walk });
    expect(seen.reply.companions?.[0].signal).toEqual({ id: "zyxwvuts9876", msg: signal.to["1"], said: signal.said });
    expect((await call(presence, { code, token: lea, pose: walk, signal: { ...signal, id: "x" } })).status).toBe(400);
  });

  it("with LIEN_DIRECT=off ignores the signal and says the direct link is off", async () => {
    process.env.LIEN_DIRECT = "off";
    const { code, lea, sami } = await pair();
    const signal = { v: 1, id: "zyxwvuts9876", to: {}, said: [] };
    const sent = await call(presence, { code, token: lea, pose: walk, signal });
    expect(sent.reply.direct).toBe(false);
    const seen = await call(presence, { code, token: sami, pose: walk });
    expect(seen.reply.companions?.[0].signal).toBeUndefined();
    delete process.env.LIEN_DIRECT;
  });

  it("with MUR_A_DEUX=off ignores the game and says the duo is off", async () => {
    process.env.MUR_A_DEUX = "off";
    const { code, lea, sami } = await pair();
    const sent = await call(presence, { code, token: lea, pose: walk, game });
    expect(sent.reply.duo).toBe(false);
    const seen = await call(presence, { code, token: sami, pose: walk });
    expect(seen.reply.companions?.[0].game).toBeUndefined();
  });
});
