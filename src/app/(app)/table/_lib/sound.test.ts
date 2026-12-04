import { describe, expect, it } from "vitest";
import { GAME_SOUND, TABLE_SOUNDS, soundRecipe, type SoundEvent } from "./sound";

const starts = (events: SoundEvent[]) => events.map((e) => e.at);
const ticks = (events: SoundEvent[]) => events.filter((e) => e.kind === "noise");

describe("the casino's sounds", () => {
  it("each have a short recipe of soft notes and noises", () => {
    for (const name of TABLE_SOUNDS) {
      const events = soundRecipe(name);
      expect(events.length, name).toBeGreaterThan(0);
      for (const e of events) {
        expect(e.at, name).toBeGreaterThanOrEqual(0);
        expect(e.at + e.length, name).toBeLessThanOrEqual(6);
        expect(e.gain, name).toBeGreaterThan(0);
        expect(e.gain, name).toBeLessThanOrEqual(0.6);
      }
    }
  });

  it("give every game its own sound", () => {
    const games = Object.keys(GAME_SOUND);
    expect(games.sort()).toEqual(["collection", "des", "jackpot", "poker", "roue", "roulette"]);
    const sounds = Object.values(GAME_SOUND);
    expect(new Set(sounds).size).toBe(sounds.length);
    for (const s of sounds) expect(TABLE_SOUNDS).toContain(s);
  });

  it("let the wheel tick all through its spin, slower and slower", () => {
    const t = ticks(soundRecipe("roue", 3.2));
    expect(t.length).toBeGreaterThanOrEqual(15);
    expect(t[0].at).toBeLessThan(0.1);
    expect(t[t.length - 1].at).toBeGreaterThan(3.2 * 0.85);
    expect(t[t.length - 1].at).toBeLessThanOrEqual(3.2);
    const gaps = starts(t).slice(1).map((at, i) => at - t[i].at);
    for (let i = 1; i < gaps.length; i += 1) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1] - 1e-9);
  });

  it("roll the roulette ball for its whole run, then let it clatter", () => {
    const events = soundRecipe("bille", 1.8);
    expect(events.some((e) => e.length >= 1.8 * 0.6)).toBe(true);
    expect(events.filter((e) => e.at >= 1.8 - 0.35).length).toBeGreaterThanOrEqual(3);
  });

  it("whirr the jackpot's reels, and stop each with one low clunk", () => {
    const whirr = ticks(soundRecipe("rouleaux", 1.9));
    expect(whirr.length).toBeGreaterThanOrEqual(12);
    expect(whirr[whirr.length - 1].at - whirr[0].at).toBeGreaterThanOrEqual(1.5);
    const clunk = soundRecipe("arret");
    expect(clunk.length).toBeLessThanOrEqual(2);
    expect(clunk.some((e) => e.kind === "tone" && e.f < 200)).toBe(true);
  });

  it("shuffle the poker deck, rattle the dice and ring the collection's glass", () => {
    const riffle = soundRecipe("melange");
    expect(ticks(riffle).length).toBeGreaterThanOrEqual(10);
    expect(Math.max(...starts(riffle))).toBeLessThanOrEqual(0.8);
    expect(soundRecipe("des").length).toBeGreaterThanOrEqual(4);
    expect(soundRecipe("vitrine").some((e) => e.kind === "tone" && e.f >= 1500)).toBe(true);
  });
});
