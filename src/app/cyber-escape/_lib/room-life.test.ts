import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  counterSign,
  BREW_SECONDS,
  CCTV_FEEDS,
  CCTV_SWITCH_SECONDS,
  cctvFeed,
  cctvShot,
  CCTV_FADE_SECONDS,
  cctvPan,
  ENERGY_MAX,
  ENERGY_PER_CUP,
  coffeeLine,
  coffeePrompt,
  humMix,
  newCoffee,
  speedFactor,
  tickCoffee,
  pressCoffee,
  RACKS,
  HEALTH_MAX,
  REACH_MAX,
  eatSnack,
  newSnacks,
  slideReach,
  snackLine,
  tickSnacks,
} from "./room-life";

describe("humMix", () => {
  it("is loud next to the racks and low across the room", () => {
    const near = humMix({ x: RACKS.x - 1.2, z: RACKS.z, yaw: 0 });
    const far = humMix({ x: -8, z: -2, yaw: 0 });
    expect(near.gain).toBeGreaterThan(0.85);
    expect(far.gain).toBeLessThan(0.25);
    expect(far.gain).toBeGreaterThan(0);
  });

  it("gets louder step by step as the player walks towards the racks", () => {
    const gains = [-8, -4, 0, 4, 8].map((x) => humMix({ x, z: RACKS.z, yaw: 0 }).gain);
    for (let i = 1; i < gains.length; i += 1) expect(gains[i]).toBeGreaterThan(gains[i - 1]);
  });

  it("comes from the right when the racks are on the right", () => {
    // Facing north (yaw 0), the racks (east) are on the right.
    expect(humMix({ x: 0, z: RACKS.z, yaw: 0 }).pan).toBeGreaterThan(0.5);
    // Facing south (yaw π), they are on the left.
    expect(humMix({ x: 0, z: RACKS.z, yaw: Math.PI }).pan).toBeLessThan(-0.5);
    // Facing them, they are in the middle.
    expect(Math.abs(humMix({ x: 0, z: RACKS.z, yaw: -Math.PI / 2 }).pan)).toBeLessThan(0.05);
  });
});

describe("coffee", () => {
  it("brews, then can be drunk, then the machine is free again", () => {
    let c = pressCoffee(newCoffee());
    expect(c.phase).toBe("brewing");
    c = tickCoffee(c, BREW_SECONDS / 2);
    expect(c.phase).toBe("brewing");
    expect(pressCoffee(c)).toEqual(c); // pressing E while it brews changes nothing
    c = tickCoffee(c, BREW_SECONDS);
    expect(c.phase).toBe("ready");
    c = pressCoffee(c);
    expect(c.phase).toBe("idle");
    expect(c.cups).toBe(1);
    expect(c.energy).toBe(ENERGY_PER_CUP);
  });

  it("never fills the energy past the top, whatever the number of cups", () => {
    let c = newCoffee();
    for (let i = 0; i < 6; i += 1) c = pressCoffee(tickCoffee(pressCoffee(c), BREW_SECONDS));
    expect(c.energy).toBe(ENERGY_MAX);
    expect(c.cups).toBe(6);
  });

  it("wears off in about a minute, and never below zero", () => {
    const drunk = pressCoffee(tickCoffee(pressCoffee(newCoffee()), BREW_SECONDS));
    expect(tickCoffee(drunk, 10).energy).toBeGreaterThan(0);
    expect(tickCoffee(drunk, 10).energy).toBeLessThan(drunk.energy);
    expect(tickCoffee(drunk, 600).energy).toBe(0);
  });

  it("makes the player faster with energy, up to 1.8 times", () => {
    expect(speedFactor(0)).toBe(1);
    expect(speedFactor(ENERGY_MAX)).toBeCloseTo(1.8);
    expect(speedFactor(50)).toBeGreaterThan(1);
    expect(speedFactor(50)).toBeLessThan(1.8);
  });

  it("says what E will do", () => {
    expect(coffeePrompt(newCoffee()).verb).toBe("Préparer un café");
    expect(coffeePrompt(pressCoffee(newCoffee())).verb).toMatch(/^Café en cours/);
    expect(coffeePrompt(tickCoffee(pressCoffee(newCoffee()), BREW_SECONDS)).verb).toBe("Boire le café");
  });

  it("has a line for every cup, the third one shaky", () => {
    expect(coffeeLine(3)).toMatch(/tremblent/);
    for (let n = 1; n < 12; n += 1) expect(coffeeLine(n)).toMatch(/\S/);
    // French typography: a non-breaking space before : ; ! ?
    for (let n = 1; n < 12; n += 1) expect(coffeeLine(n)).not.toMatch(/ [:;!?]/);
  });
});

describe("snacks", () => {
  it("fill the health bar to the top at every bite, as often as you like", () => {
    const one = eatSnack(newSnacks());
    expect(one).toEqual({ health: HEALTH_MAX, eaten: 1 });
    const half = tickSnacks(one, 45);
    expect(half.health).toBeGreaterThan(0);
    expect(half.health).toBeLessThan(HEALTH_MAX);
    expect(eatSnack(half)).toEqual({ health: HEALTH_MAX, eaten: 2 });
  });

  it("wear off slowly: a full bar lasts a minute and a half", () => {
    const full = eatSnack(newSnacks());
    expect(tickSnacks(full, 60).health).toBeGreaterThan(0);
    expect(tickSnacks(full, 90).health).toBe(0);
    expect(tickSnacks(tickSnacks(full, 200), 1).health).toBe(0);
    const still = newSnacks();
    expect(tickSnacks(still, 1)).toBe(still); // nothing to wear off: the same object
  });

  it("make the slide reach much further: up to three times with a full bar", () => {
    expect(slideReach(0)).toBe(1);
    expect(slideReach(HEALTH_MAX)).toBe(REACH_MAX);
    expect(REACH_MAX).toBe(3);
    expect(slideReach(HEALTH_MAX / 2)).toBeCloseTo(2, 6);
    expect(slideReach(-5)).toBe(1);
    expect(slideReach(500)).toBe(REACH_MAX);
  });

  it("say a line in French after each snack", () => {
    for (let n = 1; n <= 8; n += 1) {
      expect(snackLine(n).length).toBeGreaterThan(10);
      expect(snackLine(n)).not.toMatch(/ [:;!?]/);
    }
    expect(snackLine(1)).not.toBe(snackLine(2));
  });
});

describe("the CCTV wall", () => {
  it("films nine different places of the museum at any moment", () => {
    for (const t of [0, 5, 12, 47.5, 600]) {
      const shown = Array.from({ length: 9 }, (_, tile) => cctvFeed(tile, t).file);
      expect(new Set(shown).size).toBe(9);
    }
  });

  it("switches each screen to another room every few seconds", () => {
    expect(cctvFeed(0, 0).file).not.toBe(cctvFeed(0, CCTV_SWITCH_SECONDS).file);
    expect(cctvFeed(0, 0).file).toBe(cctvFeed(0, CCTV_SWITCH_SECONDS - 0.1).file);
  });

  it("cross-fades each screen to its next room instead of cutting", () => {
    const S = CCTV_SWITCH_SECONDS;
    // Mid-way through a shot: only the current room, no blend.
    expect(cctvShot(2, S / 2)).toEqual({ feed: cctvFeed(2, S / 2), next: cctvFeed(2, S), mix: 0 });
    // During the last CCTV_FADE_SECONDS the next room comes in, smoothly and in order.
    const start = S - CCTV_FADE_SECONDS;
    let previous = 0;
    for (let t = start; t < S; t += 0.05) {
      const shot = cctvShot(2, t);
      expect(shot.feed.file).toBe(cctvFeed(2, 0).file);
      expect(shot.next.file).toBe(cctvFeed(2, S).file);
      expect(shot.mix).toBeGreaterThanOrEqual(previous);
      expect(shot.mix - previous).toBeLessThan(0.2);
      previous = shot.mix;
    }
    // And right after the switch, the new room alone: no jump back.
    expect(cctvShot(2, S + 0.01).mix).toBe(0);
    expect(cctvShot(2, S + 0.01).feed.file).toBe(cctvFeed(2, S).file);
  });

  it("pans each camera slowly and smoothly, and not at all with reduced motion", () => {
    for (let t = 0; t < 120; t += 1 / 60) {
      const step = Math.abs(cctvPan(4, t + 1 / 60, false) - cctvPan(4, t, false));
      expect(step).toBeLessThan(0.002);
      expect(Math.abs(cctvPan(4, t, false))).toBeLessThanOrEqual(1);
    }
    expect(cctvPan(4, 37, true)).toBe(0);
  });

  it("names every feed, and its picture is in public/", () => {
    for (const feed of CCTV_FEEDS) {
      expect(feed.label).toMatch(/\S/);
      expect(existsSync(join(process.cwd(), "public", feed.file))).toBe(true);
    }
  });
});

describe("the LED sign above the coffee counter", () => {
  it("says what the coffee does everywhere, and the snacks only where they stand", () => {
    expect(counterSign(false).map((l) => l.what)).toEqual(["CAFÉ"]);
    expect(counterSign(true).map((l) => l.what)).toEqual(["CAFÉ", "EN-CAS"]);
    expect(counterSign(true)[1].does).toMatch(/glissades/);
  });

  it("writes French with no plain space before : ; ! ?", () => {
    for (const l of counterSign(true)) expect(`${l.what} ${l.gives} ${l.does}`).not.toMatch(/ [:;!?]/);
  });
});
