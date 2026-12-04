import { beforeEach, describe, expect, it } from "vitest";
import { forgetReplays } from "@/app/(app)/table/_lib/server/handle";
import { casinoKey, open, seal } from "@/app/(app)/table/_lib/server/token";
import type { TableView } from "@/app/(app)/table/_lib/store/view";
import { POST } from "./route";

type Reply = { token?: string; view?: TableView; error?: string; notice?: string; unlocked?: string[] };

let caller = 0;
/** Each test is its own visitor, so the rate limit of one does not count for the next. */
async function call(body: unknown, ip = `10.1.0.${(caller += 1)}`): Promise<{ status: number; reply: Reply }> {
  const response = await POST(
    new Request("https://spiderverse-ndi.xyz/api/casino", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    undefined,
  );
  return { status: response.status, reply: (await response.json()) as Reply };
}

beforeEach(() => forgetReplays());

describe("API /casino", () => {
  it("starts a game for a new visitor, sealed: the token says nothing readable", async () => {
    const { status, reply } = await call({ token: null, action: { type: "hello" } });
    expect(status).toBe(200);
    expect(reply.view?.chips).toBe(10);
    // Effects and quiet music are on by default since the user's choice of 4 December.
    expect(reply.view?.sound).toBe(true);
    expect(reply.view?.music).toBe(true);
    expect(reply.token).toMatch(/^c2\./);
    expect(reply.token).not.toContain("chips");
    expect(Buffer.from(reply.token!.slice(3), "base64url").toString("latin1")).not.toContain("chips");
  });

  it("plays a whole turn: deal, bet, and the chips follow the server only", async () => {
    let { reply } = await call({ token: null, action: { type: "deal" } });
    const game = reply.view!.round.game!;
    expect(reply.view!.round.current?.kind).toBeNull();
    const state = open(reply.token!, casinoKey()!) as { round: { current: { card: { kind: string } } } };
    const guess = state.round.current.card.kind;
    ({ reply } = await call({ token: reply.token, action: { type: "bet", game, guess, bet: 3 } }));
    expect(reply.view!.chips).toBe(13);
    expect(reply.view!.round.current?.kind).toBe(guess);
    // The browser cannot send a balance: an unknown action is refused.
    const forged = await call({ token: reply.token, action: { type: "chips", chips: 1000 } });
    expect(forged.status).toBe(400);
  });

  it("refuses a double claim, and answers a retry with the very same result", async () => {
    const dealt = (await call({ token: null, action: { type: "deal" } })).reply;
    const state = open(dealt.token!, casinoKey()!) as { round: { current: { card: { kind: string } } } };
    const bet = { type: "bet", game: dealt.view!.round.game, guess: state.round.current.card.kind, bet: 2 };
    const first = await call({ token: dealt.token, action: bet });
    expect(first.status).toBe(200);
    // The same old token and the same bet (a retry after a lost answer): the same answer, nothing paid twice.
    const retry = await call({ token: dealt.token, action: bet });
    expect(retry.reply.view?.chips).toBe(first.reply.view?.chips);
    expect(retry.reply.token).toBe(first.reply.token);
    // The same old token with another move: refused, an old save cannot be played again.
    const other = await call({ token: dealt.token, action: { ...bet, guess: bet.guess === "reel" ? "futur" : "reel" } });
    expect(other.status).toBe(409);
    // The new token, the same bet again: the game is already paid.
    const again = await call({ token: first.reply.token, action: bet });
    expect(again.status).toBe(409);
    expect(again.reply.view?.chips).toBe(first.reply.view?.chips);
  });

  it("reads a damaged or forged token as nothing, and starts afresh with a notice", async () => {
    const key = casinoKey()!;
    const { reply } = await call({ token: null, action: { type: "hello" } });
    const damaged = reply.token!.slice(0, -4) + "AAAA";
    const forgedWithOtherKey = seal({ v: 2, chips: 5000 }, Buffer.alloc(32, 7));
    for (const token of [damaged, forgedWithOtherKey, "c2.", "nimporte-quoi"]) {
      const result = await call({ token, action: { type: "hello" } });
      expect(result.status).toBe(200);
      expect(result.reply.view?.chips).toBe(10);
      expect(result.reply.notice).toContain("nouvelle partie");
    }
    expect(open(seal({ a: 1 }, key), key)).toEqual({ a: 1 });
  });

  it("refuses what is not a well-formed request", async () => {
    expect((await call("{")).status).toBe(400);
    expect((await call({ token: null })).status).toBe(400);
    expect((await call({ token: null, action: { type: "bet", game: "x", guess: "reel", bet: 1 } })).status).toBe(400);
    expect((await call({ token: "x".repeat(60_000), action: { type: "hello" } })).status).toBe(413);
  });

  it("slows down a flood from one address", async () => {
    let last = 200;
    for (let i = 0; i < 130; i += 1) last = (await call({ token: null, action: { type: "hello" } }, "10.9.9.9")).status;
    expect(last).toBe(429);
  });
});
