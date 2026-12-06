import { describe, expect, it } from "vitest";
import { formatAgo, formatDateTimeSec, formatTime, parisDateAt, startOfParisDay } from "./format";

describe("parisDateAt", () => {
  it("uses UTC+1 in winter", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    expect(parisDateAt(1, 2, 13, 0, now).toISOString()).toBe("2026-11-30T01:13:00.000Z");
  });

  it("uses UTC+2 in summer", () => {
    const now = new Date("2026-07-15T10:00:00Z");
    expect(parisDateAt(0, 2, 13, 0, now).toISOString()).toBe("2026-07-15T00:13:00.000Z");
  });

  it("picks the Paris calendar day, not the UTC one", () => {
    // 23:30 UTC on Nov 30 is already Dec 1 in Paris.
    const now = new Date("2026-11-30T23:30:00Z");
    expect(startOfParisDay(0, now).toISOString()).toBe("2026-11-30T23:00:00.000Z");
  });

  it("round-trips with formatTime (what the scenario answers rely on)", () => {
    for (const [h, m] of [
      [0, 48],
      [2, 13],
      [21, 37],
    ]) {
      const label = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      expect(formatTime(parisDateAt(1, h, m, 5))).toBe(label);
    }
  });
});

describe("formatAgo", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it.each([
    [new Date("2026-12-01T11:59:40Z"), "à l’instant"],
    [new Date("2026-12-01T11:57:00Z"), "il y a 3 min"],
    [new Date("2026-12-01T09:00:00Z"), "il y a 3 h"],
    [new Date("2026-11-27T12:00:00Z"), "il y a 4 j"],
  ])("%s → %s", (date, text) => {
    expect(formatAgo(date, now)).toBe(text);
  });
});

describe("formatDateTimeSec", () => {
  it("gives the Paris day and the time to the second", () => {
    expect(formatDateTimeSec(new Date("2026-11-30T19:13:07Z"))).toBe("lun. 30 nov., 20:13:07");
  });
});
