import { describe, expect, it } from "vitest";
import { busiestHour, foldHours, hourTotal } from "./hours";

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
