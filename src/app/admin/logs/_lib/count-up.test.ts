import { describe, expect, it } from "vitest";
import { countUpValue } from "./count-up";

describe("countUpValue", () => {
  it("starts at 0 and lands on the target", () => {
    expect(countUpValue(47, 0, 900)).toBe(0);
    expect(countUpValue(47, 900, 900)).toBe(47);
    expect(countUpValue(47, 5000, 900)).toBe(47);
  });

  it("climbs in whole steps without passing the target", () => {
    let previous = 0;
    for (let ms = 0; ms <= 900; ms += 50) {
      const v = countUpValue(47, ms, 900);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(previous);
      expect(v).toBeLessThanOrEqual(47);
      previous = v;
    }
  });

  it("stays at 0 for a zero target", () => {
    expect(countUpValue(0, 300, 900)).toBe(0);
  });
});
