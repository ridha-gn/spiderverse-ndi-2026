import { describe, expect, it } from "vitest";
import { isRight } from "@/app/cyber-escape/_lib/answers";
import { LOCKS, LOCK_IDS } from "@/app/cyber-escape/_lib/mission";
import { REPORT } from "@/app/cyber-escape/_lib/report";
import { GAME_URL, MISSION_URL, REPORT_IDEAS, SHORTCUT_URL, WALKTHROUGH } from "./guide";

const texts = [...Object.values(WALKTHROUGH).flatMap((guide) => [guide.stages, ...guide.steps]), ...REPORT_IDEAS];

describe("the judges' guide to the Cyber Escape game", () => {
  it("covers every lock, in the game's order, and every part of the report", () => {
    expect(Object.keys(WALKTHROUGH)).toEqual([...LOCK_IDS]);
    for (const lock of LOCKS) expect(WALKTHROUGH[lock.id].steps.length, lock.id).toBeGreaterThanOrEqual(3);
    expect(REPORT_IDEAS).toHaveLength(REPORT.length);
  });

  it("leads to the answers without writing one: the repository is public", () => {
    // Every word, and every pair of neighbouring words, is tried on every lock.
    const words = texts.flatMap((text) => text.split(/[\s«»"’,.;:!?()]+/).filter(Boolean));
    const tries = [...words, ...words.slice(1).map((word, i) => `${words[i]}${word}`)];
    // Not lock 6: any eight letters then A open it (« Tournezla » does), so it has no answer to keep.
    for (const id of LOCK_IDS.filter((lock) => lock !== "pwn")) {
      const found = tries.filter((value) => isRight(id, value));
      expect(found, id).toEqual([]);
    }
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
