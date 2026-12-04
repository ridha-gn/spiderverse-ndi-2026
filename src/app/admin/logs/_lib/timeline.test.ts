import { describe, expect, it } from "vitest";
import { timelineBuckets, timelineNote } from "./timeline";

const at = (iso: string) => new Date(iso);

describe("timelineBuckets", () => {
  it("groups occurrences of the same minute", () => {
    const buckets = timelineBuckets([at("2026-12-01T01:13:05Z"), at("2026-12-01T01:13:40Z"), at("2026-12-01T01:13:59Z")]);
    expect(buckets).toEqual([{ label: "02:13", n: 3 }]);
  });

  it("groups per hour when the occurrences spread over more than 3 hours", () => {
    const buckets = timelineBuckets([at("2026-12-01T01:10:00Z"), at("2026-12-01T01:50:00Z"), at("2026-12-01T06:20:00Z")]);
    expect(buckets.map((b) => b.n)).toEqual([2, 1]);
    expect(buckets[0].label).toMatch(/02\s?h$/);
  });

  it("keeps the 20 latest buckets, oldest first", () => {
    const times = Array.from({ length: 25 }, (_, i) => new Date(Date.UTC(2026, 11, 1, 1, i)));
    const buckets = timelineBuckets(times.reverse());
    expect(buckets).toHaveLength(20);
    expect(buckets[0].label).toBe("02:05");
    expect(buckets[19].label).toBe("02:24");
  });
});

describe("timelineNote", () => {
  it("says nothing when every occurrence is shown", () => {
    expect(timelineNote(150, 150)).toBeNull();
  });

  it("says how many are shown out of how many", () => {
    expect(timelineNote(1234, 200)).toBe("Les 200 dernières occurrences sur 1 234");
  });
});
