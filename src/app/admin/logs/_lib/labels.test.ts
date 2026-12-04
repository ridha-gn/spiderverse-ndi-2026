import { describe, expect, it } from "vitest";
import { LABEL_HEIGHT, stackLabels } from "./labels";

describe("stackLabels", () => {
  it("keeps labels where they are when they do not overlap", () => {
    expect(stackLabels([{ y: 100, right: false }, { y: 300, right: false }])).toEqual([100, 300]);
  });

  it("keeps labels on opposite sides of their dots where they are", () => {
    expect(stackLabels([{ y: 100, right: true }, { y: 110, right: false }])).toEqual([100, 110]);
  });

  it("pushes a second label on the same side clear of the first", () => {
    const [a, b] = stackLabels([{ y: 100, right: false }, { y: 112, right: false }]);
    expect(a).toBe(100);
    expect(Math.abs(b - a)).toBeGreaterThanOrEqual(LABEL_HEIGHT);
  });

  it("pushes it upwards when it sits just above the first", () => {
    const [a, b] = stackLabels([{ y: 100, right: false }, { y: 90, right: false }]);
    expect(a).toBe(100);
    expect(b).toBe(100 - LABEL_HEIGHT);
  });
});
