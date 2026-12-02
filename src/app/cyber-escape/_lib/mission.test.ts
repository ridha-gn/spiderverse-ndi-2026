import { describe, expect, it } from "vitest";
import { FRESH, LOCKS, LOCK_IDS, currentLock, parseProgress, reachable, withHint, withSolved } from "./mission";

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

  it("reads stored progress whatever it contains", () => {
    expect(parseProgress(null)).toBe(FRESH);
    expect(parseProgress("pwn")).toBe(FRESH);
    expect(parseProgress({ solved: ["crypto", "web", "web", "inconnu", 4], hints: { web: 99, crypto: -1, pwn: "2" } })).toEqual({
      solved: ["web", "crypto"],
      hints: { web: 3 },
    });
  });
});
