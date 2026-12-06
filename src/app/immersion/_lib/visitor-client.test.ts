import { describe, expect, it } from "vitest";
import { deleteVisitor, findVisitor, register, sendProgress } from "./visitor-client";

const flat = (text: string) => text.replace(/ /g, " ");
const LINA = { code: "V-7K4Q-2P9X", name: "Lina", level: 1, rooms: [], mvp: false };

type Sent = { url: string; init: RequestInit };
/** A fake server: answers with `status` and `body`, and remembers what was sent. */
function server(status: number, body?: unknown) {
  const sent: Sent[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { fetcher, sent };
}

describe("the visit's calls to the visitor register", () => {
  it("registers a name and gets the badge back", async () => {
    const { fetcher, sent } = server(201, LINA);
    expect(await register("Lina", fetcher)).toEqual({ ok: true, visitor: LINA });
    expect(sent[0].url).toBe("/api/visiteurs");
    expect(sent[0].init.method).toBe("POST");
    expect(JSON.parse(String(sent[0].init.body))).toEqual({ name: "Lina" });
  });

  it("finds a visitor by their ID, sent in the body and never in the address", async () => {
    const { fetcher, sent } = server(200, LINA);
    expect(await findVisitor("V-7K4Q-2P9X", fetcher)).toEqual({ ok: true, visitor: LINA });
    expect(sent[0].url).toBe("/api/visiteurs/retrouver");
    expect(sent[0].url).not.toContain("7K4Q");
    expect(JSON.parse(String(sent[0].init.body))).toEqual({ code: "V-7K4Q-2P9X" });
  });

  it("tells a refused name, an unknown ID and too many tries apart", async () => {
    expect(await register("<b>", server(400, { error: "Seulement des lettres." }).fetcher)).toEqual({
      ok: false,
      reason: "invalid",
      message: "Seulement des lettres.",
    });
    const unknown = await findVisitor("V-2222-2222", server(404, { error: "Aucun badge ne porte ce numéro." }).fetcher);
    expect(unknown).toMatchObject({ ok: false, reason: "not-found" });
    const busy = await findVisitor("V-2222-2222", server(429, { error: "…" }).fetcher);
    expect(busy.ok ? null : flat(busy.message)).toBe("Trop d’essais : réessayez dans une minute.");
    expect(busy).toMatchObject({ reason: "busy" });
  });

  it("says the register is down when the server fails or cannot be reached", async () => {
    const offline = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    for (const fetcher of [offline, server(500, { error: "x" }).fetcher, server(503).fetcher]) {
      const answer = await findVisitor("V-2222-2222", fetcher);
      expect(answer).toMatchObject({ ok: false, reason: "down" });
      expect(answer.ok ? null : flat(answer.message)).toBe("Notre registre ne répond pas pour le moment.");
    }
  });

  it("sends the rooms visited and the MVP card, and reads them back", async () => {
    const reply = { ...LINA, level: 3, rooms: ["espace", "sante"], mvp: true };
    const { fetcher, sent } = server(200, reply);
    expect(await sendProgress("V-7K4Q-2P9X", { rooms: ["sante"], mvp: true }, fetcher)).toEqual({ ok: true, visitor: reply });
    expect(sent[0].url).toBe("/api/visiteurs/progres");
    expect(JSON.parse(String(sent[0].init.body))).toEqual({ code: "V-7K4Q-2P9X", rooms: ["sante"], mvp: true });
  });

  it("reads a register that says nothing of rooms as none, and no MVP card", async () => {
    const { fetcher } = server(200, { code: "V-7K4Q-2P9X", name: "Lina", level: 1, rooms: "x", mvp: "yes" });
    expect(await findVisitor("V-7K4Q-2P9X", fetcher)).toEqual({ ok: true, visitor: LINA });
  });

  it("deletes a profile, and says whether it worked", async () => {
    expect(await deleteVisitor("V-7K4Q-2P9X", server(204).fetcher)).toBe(true);
    expect(await deleteVisitor("V-7K4Q-2P9X", server(500, { error: "x" }).fetcher)).toBe(false);
  });
});
