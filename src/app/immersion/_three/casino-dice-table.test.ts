import { describe, expect, it } from "vitest";
import { toFaces } from "./casino-dice-table";

describe("toFaces", () => {
  it("keeps one or two whole faces from 1 to 6", () => {
    expect(toFaces([4])).toEqual([4]);
    expect(toFaces([6, 1])).toEqual([6, 1]);
  });

  it("refuses anything else: no throw", () => {
    expect(toFaces([])).toBeNull();
    expect(toFaces([1, 2, 3])).toBeNull();
    expect(toFaces([0])).toBeNull();
    expect(toFaces([7, 2])).toBeNull();
    expect(toFaces([2.5])).toBeNull();
    expect(toFaces([Number.NaN])).toBeNull();
  });
});
