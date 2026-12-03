import { describe, expect, it } from "vitest";
import {
  FRESH,
  HINTS_TOTAL,
  JURY_QUERY,
  LOCKS,
  LOCK_IDS,
  currentLock,
  duration,
  grade,
  hintsUsed,
  juryShortcut,
  parseProgress,
  reachable,
  withHint,
  withReport,
  withSolved,
  withStart,
} from "./mission";

describe("the mission", () => {
  it("has six locks, one per category of the challenge", () => {
    expect(LOCKS.map((lock) => lock.id)).toEqual([...LOCK_IDS]);
    expect(LOCKS.map((lock) => lock.category)).toEqual([
      "Web Security",
      "Cryptography",
      "Digital Forensics",
      "Network Security",
      "Reverse Engineering",
      "Pwn",
    ]);
  });

  it("gives every lock a story, three hints and a lesson", () => {
    for (const lock of LOCKS) {
      expect(lock.ready, lock.id).toBe(true);
      expect(lock.story.length).toBeGreaterThan(40);
      expect(lock.hints).toHaveLength(3);
      expect(lock.lesson.length).toBeGreaterThan(40);
    }
  });

  it("opens the locks in order", () => {
    expect(currentLock(FRESH)?.id).toBe("web");
    const one = withSolved(FRESH, "web");
    expect(currentLock(one)?.id).toBe("crypto");
    expect(reachable(FRESH, "crypto")).toBe(false);
    expect(reachable(one, "crypto")).toBe(true);
    expect(withSolved(one, "web")).toBe(one);
    expect(currentLock({ solved: [...LOCK_IDS], hints: {} })).toBeNull();
  });

  it("never shows more hints than a lock has", () => {
    let progress = FRESH;
    for (let i = 0; i < 6; i += 1) progress = withHint(progress, "web");
    expect(progress.hints.web).toBe(3);
    expect(withHint(progress, "web")).toBe(progress);
  });

  it("times the mission from its first opening to the report", () => {
    const started = withStart(FRESH, 1_000);
    expect(started.started).toBe(1_000);
    expect(withStart(started, 9_000)).toBe(started);
    // A mission begun before the clock existed gets no start rather than a wrong one.
    const older = withSolved(FRESH, "web");
    expect(withStart(older, 9_000)).toBe(older);

    expect(withReport(withSolved(started, "web"), 5_000).finished).toBeUndefined();
    const all = LOCK_IDS.reduce((progress, id) => withSolved(progress, id), started);
    const done = withReport(all, 1_000 + 23 * 60_000);
    expect(done.finished).toBe(1_000 + 23 * 60_000);
    expect(withReport(done, 99_999_999)).toBe(done);
    expect(duration(done)).toBe("23 min");
    expect(duration({ ...done, finished: 1_000 + 65 * 60_000 })).toBe("1 h 05");
    expect(duration({ ...done, started: undefined })).toBeNull();
  });

  it("grades the analyst by the hints asked for, every grade being a success", () => {
    expect(HINTS_TOTAL).toBe(18);
    expect(hintsUsed({ solved: [], hints: { web: 2, pwn: 3 } })).toBe(5);
    expect(grade(0)).toEqual({ stars: 3, title: "Analyste d’élite" });
    expect(grade(3).stars).toBe(3);
    expect(grade(4).stars).toBe(2);
    expect(grade(9).stars).toBe(2);
    expect(grade(10).stars).toBe(1);
    expect(grade(HINTS_TOTAL).stars).toBe(1);
  });

  it("opens the six locks for the judges' shortcut, without a grade to show", () => {
    const shortcut = juryShortcut(7_000);
    expect(shortcut).toEqual({ solved: [...LOCK_IDS], hints: {}, started: 7_000, jury: true });
    expect(currentLock(shortcut)).toBeNull();
    // The report still has to be filed, and the mark survives it and a reload.
    const filed = withReport(shortcut, 9_000);
    expect(filed.finished).toBe(9_000);
    expect(parseProgress(JSON.parse(JSON.stringify(filed)))).toEqual(filed);
    // The mark only means something with the six locks open.
    expect(parseProgress({ solved: ["web"], hints: {}, jury: true }).jury).toBeUndefined();
    expect(parseProgress({ solved: [...LOCK_IDS], hints: {}, jury: "oui" }).jury).toBeUndefined();
    expect(JURY_QUERY).toEqual({ name: "parcours", value: "jury" });
  });

  it("reads stored progress whatever it contains", () => {
    expect(parseProgress({ solved: [], hints: {}, started: 5 })).toEqual({ solved: [], hints: {}, started: 5 });
    expect(parseProgress({ solved: [...LOCK_IDS], hints: {}, finished: 9 }).finished).toBe(9);
    // No ending before the six locks are open, and no odd times.
    expect(parseProgress({ solved: ["web"], hints: {}, started: "5", finished: 9 })).toEqual({ solved: ["web"], hints: {} });
    expect(parseProgress({ solved: [], hints: {}, started: -1 })).toBe(FRESH);
    expect(parseProgress(null)).toBe(FRESH);
    expect(parseProgress("pwn")).toBe(FRESH);
    expect(parseProgress({ solved: ["crypto", "web", "web", "inconnu", 4], hints: { web: 99, crypto: -1, pwn: "2" } })).toEqual({
      solved: ["web", "crypto"],
      hints: { web: 3 },
    });
  });
});
