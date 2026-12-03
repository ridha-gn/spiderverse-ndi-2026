import { describe, expect, it } from "vitest";
import { CHALLENGE_IDS } from "@/app/cyber-escape/_lib/game";
import { escapeKey, puzzle } from "@/app/cyber-escape/_lib/server/secrets";
import { GAME_URL, MISSION_URL, SHORTCUT_URL, WALKTHROUGH } from "./guide";

const texts = Object.values(WALKTHROUGH).flatMap((guide) => [guide.stages, ...guide.steps, guide.then]);

describe("the judges' guide to the Cyber Escape game", () => {
  it("covers the three challenges, in the game's order", () => {
    expect(Object.keys(WALKTHROUGH)).toEqual([...CHALLENGE_IDS]);
    for (const id of CHALLENGE_IDS) expect(WALKTHROUGH[id].steps.length, id).toBeGreaterThanOrEqual(3);
  });

  it("leads to the answers without writing one: the repository is public", () => {
    const found = escapeKey({ NODE_ENV: "test" });
    expect(found).not.toBeNull();
    const p = puzzle(found!.key);
    const all = texts.join("\n");
    for (const value of [p.curatorPassword, p.zipPassword, p.eraserIp, p.sessionKey, p.shutdownCode]) expect(all).not.toContain(value);
  });

  it("writes French the French way: a non-breaking space before : ; ! ?", () => {
    for (const text of texts) expect(text, text).not.toMatch(/ [:;!?]/);
  });

  it("sends judges to the game's own subdomain, with the shortcut offered", () => {
    expect(GAME_URL).toBe("https://cyber-escape.spiderverse-ndi.xyz");
    expect(MISSION_URL).toBe(`${GAME_URL}/mission`);
    expect(new URL(SHORTCUT_URL).searchParams.get("parcours")).toBe("jury");
  });
});
