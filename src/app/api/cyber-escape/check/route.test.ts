import { describe, expect, it } from "vitest";
import { visit } from "@/app/cyber-escape/_lib/intranet";
import { POST } from "./route";

/** The answer of the first lock, read where the player finds it: this file gives nothing away. */
function webAnswer(): string {
  const home = visit("/");
  const notes = visit("/sauvegarde/notes-stagiaire.txt");
  if (home.kind !== "login" || notes.kind !== "text") throw new Error("the portal has changed");
  return `${/identifiant : (\S+)/.exec(home.source)?.[1]} : ${/mot de passe = (\S+)/.exec(notes.body)?.[1]?.toUpperCase()}`;
}

let caller = 0;
/** Each test is its own visitor, so the rate limit of one does not count for the next. */
const call = (body: unknown, ip = `10.0.0.${(caller += 1)}`) =>
  POST(
    new Request("https://spiderverse-ndi.xyz/api/cyber-escape/check", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    undefined,
  );

describe("API /cyber-escape/check", () => {
  it("says yes to the right answer and no to a wrong one, without giving anything away", async () => {
    const right = await call({ lock: "web", answer: webAnswer() });
    expect(await right.json()).toEqual({ ok: true });
    const wrong = await call({ lock: "web", answer: "admin:admin" });
    expect(wrong.status).toBe(200);
    expect(await wrong.text()).toBe('{"ok":false}');
  });

  it("refuses what is not a well-formed answer", async () => {
    expect((await call("{")).status).toBe(400);
    expect((await call([1, 2])).status).toBe(400);
    expect((await call({ lock: "coffre", answer: "x" })).status).toBe(400);
    expect((await call({ lock: "web", answer: 12 })).status).toBe(400);
    expect((await call({ lock: "web", answer: "x".repeat(81) })).status).toBe(400);
    expect((await call({ lock: "web", answer: "x".repeat(2000) })).status).toBe(413);
  });

  it("slows down someone who tries every answer", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 22; i += 1) statuses.push((await call({ lock: "web", answer: `essai:${i}` }, "10.9.9.9")).status);
    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses.slice(20)).toEqual([429, 429]);
  });
});
