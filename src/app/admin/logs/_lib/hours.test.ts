import { describe, expect, it } from "vitest";
import { busiestHour, foldHours, hourTotal, lastDayBars, lastDayStart } from "./hours";

describe("foldHours", () => {
  it("always gives the 24 hours of the day, in order", () => {
    const hours = foldHours([]);
    expect(hours).toHaveLength(24);
    expect(hours.map((h) => h.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(hours.every((h) => hourTotal(h) === 0)).toBe(true);
  });

  it("keeps the levels apart and adds repeated rows up", () => {
    const hours = foldHours([
      { hour: 2, level: "error", n: 40 },
      { hour: 2, level: "info", n: 3 },
      { hour: 2, level: "error", n: 1 },
    ]);
    expect(hours[2]).toEqual({ hour: 2, error: 41, warning: 0, info: 3 });
  });

  it("ignores hours that are not hours of the day", () => {
    const hours = foldHours([
      { hour: 24, level: "error", n: 5 },
      { hour: 2.5, level: "error", n: 5 },
      { hour: -1, level: "error", n: 5 },
    ]);
    expect(hours.every((h) => hourTotal(h) === 0)).toBe(true);
  });
});

describe("busiestHour", () => {
  it("picks the hour with the most occurrences", () => {
    const hours = foldHours([
      { hour: 18, level: "warning", n: 5 },
      { hour: 2, level: "error", n: 41 },
    ]);
    expect(busiestHour(hours)?.hour).toBe(2);
  });

  it("picks the earlier hour on a tie", () => {
    const hours = foldHours([
      { hour: 9, level: "info", n: 4 },
      { hour: 7, level: "error", n: 4 },
    ]);
    expect(busiestHour(hours)?.hour).toBe(7);
  });

  it("is null when nothing happened", () => {
    expect(busiestHour(foldHours([]))).toBeNull();
  });
});

describe("lastDayBars", () => {
  const h = foldHours([
    { hour: 3, level: "error", n: 5 },
    { hour: 14, level: "error", n: 2 },
    { hour: 3, level: "warning", n: 9 },
    { hour: 14, level: "info", n: 7 },
  ]);

  it("gives 24 error counts ending with the current hour", () => {
    const bars = lastDayBars(h, 14);
    expect(bars).toHaveLength(24);
    expect(bars[23]).toBe(2);
    expect(bars[23 - (14 - 3)]).toBe(5);
  });

  it("starts the day just after the current hour", () => {
    const bars = lastDayBars(foldHours([{ hour: 0, level: "error", n: 4 }, { hour: 1, level: "error", n: 6 }]), 0);
    expect(bars[23]).toBe(4);
    expect(bars[0]).toBe(6);
  });

  it("counts errors only", () => {
    expect(lastDayBars(h, 14).reduce((a, b) => a + b, 0)).toBe(7);
  });

  it("is flat when nothing happened", () => {
    expect(lastDayBars(foldHours([]), 9)).toEqual(Array(24).fill(0));
  });
});

describe("lastDayStart", () => {
  it("starts at the top of the hour 23 hours back, so the newest bar holds only this hour", () => {
    expect(lastDayStart(new Date("2026-12-06T13:25:10Z")).toISOString()).toBe("2026-12-05T14:00:00.000Z");
    expect(lastDayStart(new Date("2026-12-06T14:00:00Z")).toISOString()).toBe("2026-12-05T15:00:00.000Z");
  });
});
