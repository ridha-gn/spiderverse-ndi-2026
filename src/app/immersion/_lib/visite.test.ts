import { describe, expect, it } from "vitest";
import {
  checkSignal,
  signalFor,
  SDP_MAX,
  closeUp,
  standSlot,
  MAX_VISITORS,
  REFUSALS,
  VISIT_TIMES,
  addSample,
  checkGame,
  checkPose,
  isSeatToken,
  lerpAngle,
  newSeatToken,
  newVisitCode,
  nextDelay,
  normaliseVisitCode,
  packFlags,
  presence,
  sampleAt,
  seatColour,
  seatFor,
  unpackFlags,
  visitLink,
  type Sample,
} from "./visite";

const pose = { area: "rotonde", x: 1.234, y: 0, z: -3.5, yaw: 0.5, walking: true, running: false, sliding: false, light: "off" };
const now = new Date("2026-12-07T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("the visit code", () => {
  it("is four characters that cannot be misread", () => {
    for (let i = 0; i < 50; i += 1) expect(newVisitCode()).toMatch(/^[2-9A-HJ-NP-Z]{4}$/);
    expect(newVisitCode(() => new Uint8Array([0, 31, 32, 9]))).toBe("2Z2B");
  });

  it("is read from a link whatever its case, and refused when it cannot be one", () => {
    expect(normaliseVisitCode(" k7qp ")).toBe("K7QP");
    for (const bad of ["K7Q", "K7QPX", "K0QP", "KIQP", "K7Q-", 42, null, undefined]) expect(normaliseVisitCode(bad)).toBeNull();
  });

  it("goes into a link to the 3D visit", () => {
    expect(visitLink("https://spiderverse-ndi.xyz", "K7QP")).toBe("https://spiderverse-ndi.xyz/immersion?visite=K7QP");
  });

  it("each seat has a 128-bit token", () => {
    const token = newSeatToken();
    expect(isSeatToken(token)).toBe(true);
    expect(token).not.toBe(newSeatToken());
    expect(isSeatToken("abc")).toBe(false);
    expect(isSeatToken(token.toUpperCase())).toBe(false);
  });
});

describe("a pose", () => {
  it("is checked and rounded", () => {
    expect(checkPose(pose)).toEqual({ ...pose, x: 1.23 });
    expect(checkPose({ ...pose, yaw: Math.PI * 3 })!.yaw).toBeCloseTo(Math.PI, 2);
  });

  it("refuses anything missing, out of range or unexpected", () => {
    for (const bad of [
      null,
      [],
      "rotonde",
      { ...pose, area: "Rotonde<script>" },
      { ...pose, area: "" },
      { ...pose, x: Number.NaN },
      { ...pose, z: 1e6 },
      { ...pose, light: "laser" },
      { ...pose, walking: "yes" },
      { ...pose, running: undefined },
    ]) {
      expect(checkPose(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("packs its flags into one small number and back", () => {
    for (const light of ["off", "white", "uv"] as const) {
      for (const flags of [
        { walking: true, running: false, sliding: false, light },
        { walking: true, running: true, sliding: true, light },
        { walking: false, running: false, sliding: true, light },
      ]) {
        expect(unpackFlags(packFlags(flags))).toEqual(flags);
      }
    }
    expect(packFlags({ walking: true, running: true, sliding: true, light: "uv" })).toBeLessThan(32);
  });
});

describe("joining a visit", () => {
  it("an unknown code has no seat at all", () => {
    expect(seatFor([], now)).toEqual({ ok: false, reason: "unknown" });
  });

  it("takes the lowest free seat", () => {
    expect(seatFor([{ seat: 0, updatedAt: now }], now)).toEqual({ ok: true, seat: 1 });
    expect(seatFor([{ seat: 0, updatedAt: now }, { seat: 2, updatedAt: now }], now)).toEqual({ ok: true, seat: 1 });
  });

  it("is full with four visitors heard from within a minute, and a quiet seat is free again", () => {
    const four = [0, 1, 2, 3].map((seat) => ({ seat, updatedAt: ago(1000) }));
    expect(seatFor(four, now)).toEqual({ ok: false, reason: "full" });
    four[2].updatedAt = ago(VISIT_TIMES.seat + 1);
    expect(seatFor(four, now)).toEqual({ ok: true, seat: 2 });
    expect(MAX_VISITORS).toBe(4);
  });

  it("has expired when nobody has moved for a quarter of an hour", () => {
    expect(seatFor([{ seat: 0, updatedAt: ago(VISIT_TIMES.visit + 1) }], now)).toEqual({ ok: false, reason: "expired" });
    expect(seatFor([{ seat: 0, updatedAt: ago(VISIT_TIMES.visit - 1) }], now)).toEqual({ ok: true, seat: 0 });
  });

  it("explains each refusal in French", () => {
    for (const words of Object.values(REFUSALS)) expect(words).toMatch(/^[A-Z].+\.$/);
    expect(REFUSALS.full).toContain("4 visiteurs");
  });

  it("gives each seat its own colour", () => {
    expect(new Set([0, 1, 2, 3].map((s) => seatColour(s).hex)).size).toBe(4);
    expect(seatColour(5)).toBe(seatColour(1));
  });
});

describe("drawing a companion", () => {
  const sample = (at: number, x: number, extra: Partial<Sample> = {}): Sample => ({ ...(checkPose(pose)!), x, at, ...extra });

  it("glides between two updates", () => {
    const samples = [sample(0, 0), sample(200, 2)];
    expect(sampleAt(samples, 100)!.x).toBeCloseTo(1);
    expect(sampleAt(samples, -50)!.x).toBe(0);
    expect(sampleAt(samples, 500)!.x).toBe(2);
    expect(sampleAt([], 0)).toBeNull();
  });

  it("turns the short way round", () => {
    expect(lerpAngle(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
    expect(lerpAngle(0.2, 0.4, 0.5)).toBeCloseTo(0.3);
  });

  it("never blends a change of area", () => {
    const samples = [sample(0, 0), sample(200, 8, { area: "sante" })];
    expect(sampleAt(samples, 100)).toMatchObject({ x: 8, area: "sante" });
  });

  it("keeps a short list in time order", () => {
    let samples: Sample[] = [];
    for (let i = 0; i < 20; i += 1) samples = addSample(samples, sample(i * 100, i));
    expect(samples).toHaveLength(12);
    expect(addSample(samples, sample(1900, 99))).toBe(samples);
  });

  it("fades out someone gone quiet", () => {
    expect(presence(0)).toBe(1);
    expect(presence(VISIT_TIMES.fadeFrom)).toBe(1);
    expect(presence((VISIT_TIMES.fadeFrom + VISIT_TIMES.fadeTo) / 2)).toBeCloseTo(0.5);
    expect(presence(VISIT_TIMES.fadeTo)).toBe(0);
  });

  it("updates quickly while anyone moves, rarely otherwise", () => {
    expect(nextDelay(true, false)).toBe(VISIT_TIMES.active);
    expect(1000 / VISIT_TIMES.active).toBeGreaterThanOrEqual(4);
    expect(nextDelay(false, false)).toBe(VISIT_TIMES.still);
    expect(nextDelay(true, true)).toBe(VISIT_TIMES.hidden);
    expect(VISIT_TIMES.hidden).toBeLessThan(VISIT_TIMES.seat);
  });
});

const GAME = {
  v: 1,
  header: { match: "a1b2c3d4e5f6", host: 0, guest: 1, slow: false, startAt: 1_765_000_000_000 },
  phase: "play",
  paddle: { x: 400.5, w: 120 },
  balls: [{ ball: "L0-0", seq: 3, by: 0, t: 1200.5, x: 300, y: 400, vx: 150, vy: -410, contact: 900 }],
  facts: [["s", "L0-0", 16, 0], ["h", "planete-01", 425, 0, 1], ["b", 9000, 0], ["t", "L0-1", 1800, 0], ["c", "photo:planete-01", 1500, 0]],
  pauses: [[2000, 2600], [5000, null]],
  slow: false,
};

describe("the wall à deux sent with a pose", () => {
  it("is kept as sent when well formed, and null clears it", () => {
    expect(checkGame(GAME)).toEqual(GAME);
    expect(checkGame(null)).toBeNull();
    expect(checkGame(undefined)).toBeNull();
  });
  it("refuses anything malformed or over 8 KB", () => {
    const bad = [
      "x".repeat(9000),
      [],
      { ...GAME, v: 2 },
      { ...GAME, phase: "triche" },
      { ...GAME, paddle: { x: Number.NaN, w: 120 } },
      { ...GAME, header: { ...GAME.header, match: "<script>" } },
      { ...GAME, header: { ...GAME.header, host: 9 } },
      { ...GAME, balls: [{ ...GAME.balls[0], vx: "vite" }] },
      { ...GAME, facts: [["z", "x", 1, 0]] },
      { ...GAME, facts: [["h", "planete-01", 1, 0]] },
      { ...GAME, pauses: [[1, "x"]] },
      { ...GAME, gone: -1 },
      { ...GAME, extra: true },
      { ...GAME, facts: Array.from({ length: 400 }, () => ["h", "planete-01-tres-long-identifiant", 123456789, 0, 0]) },
    ];
    for (const game of bad) expect(checkGame(game)).toBe("invalid");
  });
});

describe("standing at the wall's screen", () => {
  it("gives every seat its own place, side by side, nobody at the centre where the eyes are", () => {
    const slots = [0, 1, 2, 3].map(standSlot);
    expect(new Set(slots).size).toBe(4);
    for (const slot of slots) expect(Math.abs(slot)).toBeGreaterThanOrEqual(0.6);
    // Shoulder to shoulder, never one inside the other.
    const sorted = [...slots].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i += 1) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(1);
    // The first two visitors stand either side of the centre.
    expect(standSlot(0)).toBe(-standSlot(1));
  });
  it("hides a companion's character that is right against the eyes, and fades it in a step away", () => {
    expect(closeUp(0)).toBe(0);
    expect(closeUp(0.7)).toBe(0);
    expect(closeUp(0.9)).toBeCloseTo(0.5);
    expect(closeUp(1.1)).toBe(1);
    expect(closeUp(5)).toBe(1);
  });
});

describe("the direct link's signal", () => {
  const message = { for: "abcdefgh1234", kind: "offer", n: 0, sdp: "v=0" };
  const post = { v: 1, id: "zyxwvuts9876", to: { "1": message, "3": { ...message, kind: "answer" } }, said: [{ id: "a1", t: 1000, text: "Salut !" }] };
  it("keeps a well-formed post, and nothing is none", () => {
    expect(checkSignal(post)).toEqual(post);
    expect(checkSignal(undefined)).toBeNull();
    expect(checkSignal(null)).toBeNull();
  });
  it("refuses anything else", () => {
    expect(checkSignal("x")).toBe("invalid");
    expect(checkSignal({ ...post, v: 2 })).toBe("invalid");
    expect(checkSignal({ ...post, extra: 1 })).toBe("invalid");
    expect(checkSignal({ ...post, id: "short" })).toBe("invalid");
    expect(checkSignal({ ...post, to: { "4": message } })).toBe("invalid");
    expect(checkSignal({ ...post, to: { "1": { ...message, kind: "other" } } })).toBe("invalid");
    expect(checkSignal({ ...post, to: { "1": { ...message, sdp: "x".repeat(SDP_MAX + 1) } } })).toBe("invalid");
    expect(checkSignal({ ...post, to: { "1": { ...message, more: true } } })).toBe("invalid");
    expect(checkSignal({ ...post, said: [{ id: "a1", t: 1, text: "x".repeat(241) }] })).toBe("invalid");
    expect(checkSignal({ ...post, said: Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, t: 1, text: "x" })) })).toBe("invalid");
    expect(checkSignal({ ...post, said: [{ id: "a1", t: 1, text: "" }] })).toBe("invalid");
  });
  it("gives each seat only its own message", () => {
    const ok = checkSignal(post);
    if (!ok || ok === "invalid") throw new Error("the post should pass");
    expect(signalFor(ok, 1)).toEqual({ id: "zyxwvuts9876", msg: message, said: post.said });
    expect(signalFor(ok, 2)).toEqual({ id: "zyxwvuts9876", said: post.said });
  });
});
