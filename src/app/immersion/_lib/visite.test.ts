import { describe, expect, it } from "vitest";
import {
  MAX_VISITORS,
  REFUSALS,
  VISIT_TIMES,
  addSample,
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
