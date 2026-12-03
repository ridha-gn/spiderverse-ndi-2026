import { describe, expect, it } from "vitest";
import { OPTION_IDS, REPORT, type OptionId } from "@/app/cyber-escape/_lib/report";
import { POST } from "./route";

let caller = 0;
/** Each call is its own visitor, so the rate limit of one does not count for the next. */
const call = (body: unknown, ip = `10.1.0.${(caller += 1)}`) =>
  POST(
    new Request("https://spiderverse-ndi.xyz/api/cyber-escape/report", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    undefined,
  );

describe("API /cyber-escape/report", () => {
  it("names the parts to look at again, and accepts the report once they are right", async () => {
    // Played as a player would: send, then change only what the server says is wrong.
    const answers: OptionId[] = REPORT.map(() => "a");
    for (const option of OPTION_IDS) {
      const response = await call({ answers });
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(Object.keys(body).sort()).toEqual(["ok", "wrong"]);
      if (body.ok) break;
      const next = OPTION_IDS[OPTION_IDS.indexOf(option) + 1];
      for (const index of body.wrong as number[]) answers[index] = next;
    }
    expect(await (await call({ answers })).json()).toEqual({ ok: true, wrong: [] });
  });

  it("refuses what is not a full report", async () => {
    for (const body of ["pas du json", [], {}, { answers: ["a"] }, { answers: REPORT.map(() => "z") }, { answers: "aaaaaaa" }]) {
      expect((await call(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await call({ answers: REPORT.map(() => "a"), padding: "x".repeat(400) })).status).toBe(413);
  });

  it("slows down a visitor who tries too often, with the locks' allowance", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 22; i += 1) statuses.push((await call({ answers: REPORT.map(() => "a") }, "10.1.9.9")).status);
    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});
