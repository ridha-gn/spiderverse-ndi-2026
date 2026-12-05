import { afterEach, describe, expect, it } from "vitest";
import { POST as create } from "./route";
import { POST as find } from "./retrouver/route";
import { POST as remove } from "./supprimer/route";

type Reply = { code?: string; name?: string; level?: number; error?: string };
type Handler = (request: Request, context: undefined) => Promise<Response> | Response;

const holder = globalThis as typeof globalThis & { __visitorStore?: unknown };
const flat = (text = "") => text.replace(/ /g, " ");

let caller = 0;
/** Each test is its own visitor, so the rate limit of one does not count for the next. */
const nextIp = () => `10.7.0.${(caller += 1)}`;

async function call(handler: Handler, body: unknown, options: { ip?: string; headers?: Record<string, string> } = {}) {
  const response = await handler(
    new Request("https://spiderverse-ndi.xyz/api/visiteurs", {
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
  delete holder.__visitorStore;
});

describe("API /visiteurs", () => {
  it("creates a visitor, finds them by the ID however it is typed, then deletes them", async () => {
    const created = await call(create, { name: "  Lina " });
    expect(created.status).toBe(201);
    expect(created.reply).toEqual({ code: expect.stringMatching(/^V-/), name: "Lina", level: 1 });
    const code = created.reply.code!;

    const found = await call(find, { code: code.toLowerCase().replace(/-/g, " ") });
    expect(found).toEqual({ status: 200, reply: { code, name: "Lina", level: 1 } });

    expect((await call(remove, { code })).status).toBe(204);
    const gone = await call(find, { code });
    expect(gone.status).toBe(404);
    expect(flat(gone.reply.error)).toBe("Aucun badge ne porte ce numéro.");
    // Deleting an unknown ID answers the same: it tells nothing about who exists.
    expect((await call(remove, { code })).status).toBe(204);
  });

  it("refuses a name that is not one, and an ID that cannot be one, in French", async () => {
    const name = await call(create, { name: "<script>" });
    expect(name.status).toBe(400);
    expect(flat(name.reply.error)).toBe("Seulement des lettres, des espaces, des tirets et des apostrophes.");
    expect((await call(create, {})).status).toBe(400);
    const code = await call(find, { code: "V-7K4Q" });
    expect(code.status).toBe(400);
    expect(flat(code.reply.error)).toBe("Un numéro de visiteur s’écrit comme V-7K4Q-2P9X.");
    expect((await call(remove, { code: 42 })).status).toBe(400);
  });

  it("slows down whoever creates too many badges or tries too many IDs", async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i += 1) expect((await call(create, { name: "Lina" }, { ip })).status).toBe(201);
    const sixth = await call(create, { name: "Lina" }, { ip });
    expect(sixth.status).toBe(429);
    expect(sixth.reply.error).toBeTruthy();

    const other = nextIp();
    for (let i = 0; i < 10; i += 1) expect((await call(find, { code: "V-2222-2222" }, { ip: other })).status).toBe(404);
    expect((await call(find, { code: "V-2222-2222" }, { ip: other })).status).toBe(429);
  });

  it("only answers the museum's own pages, and only small JSON objects", async () => {
    expect((await call(create, { name: "Lina" }, { headers: { "sec-fetch-site": "cross-site" } })).status).toBe(403);
    expect((await call(find, { code: "V-2222-2222" }, { headers: { origin: "https://ailleurs.example" } })).status).toBe(403);
    expect((await call(create, { name: "a".repeat(2000) })).status).toBe(413);
    expect((await call(create, "Lina", { headers: { "content-type": "text/plain" } })).status).toBe(415);
    expect((await call(create, "[]")).status).toBe(400);
    expect((await call(create, "{not json")).status).toBe(400);
  });

  it("turns a register failure into a logged, polite error", async () => {
    const broken = async () => {
      throw new Error("database down");
    };
    holder.__visitorStore = { create: broken, find: broken, remove: broken };
    const reply = await call(create, { name: "Lina" });
    expect(reply.status).toBe(500);
    expect(reply.reply.error).toMatch(/Une erreur est survenue/);
  });
});
