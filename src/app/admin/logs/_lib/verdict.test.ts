import { describe, expect, it } from "vitest";
import { dayWord, parisClock } from "./format";
import type { IncidentRow } from "./queries";
import { verdictHeadline, worstIncident } from "./verdict";

const now = new Date("2026-12-01T10:00:00Z"); // 11:00 in Paris

function incident(partial: Partial<IncidentRow>): IncidentRow {
  return {
    fingerprint: "0123456789abcdef",
    component: "QuizEngine",
    message: "Réponse vide",
    level: "error",
    count: 40,
    sessions: 26,
    firstSeen: new Date("2026-11-30T01:13:05Z"), // 02:13 Paris, yesterday
    lastSeen: new Date("2026-11-30T01:15:00Z"),
    ...partial,
  };
}

describe("parisClock", () => {
  it("returns the Paris time of day in hours", () => {
    expect(parisClock(new Date("2026-11-30T01:13:00Z"))).toBeCloseTo(2 + 13 / 60);
    expect(parisClock(new Date("2026-07-15T22:30:00Z"))).toBeCloseTo(0.5); // summer: UTC+2
  });
});

describe("dayWord", () => {
  it("says Aujourd’hui, Hier or the date", () => {
    expect(dayWord(new Date("2026-12-01T08:00:00Z"), now)).toBe("Aujourd’hui");
    expect(dayWord(new Date("2026-11-30T01:13:00Z"), now)).toBe("Hier");
    expect(dayWord(new Date("2026-11-28T12:00:00Z"), now)).toBe("Le 28 novembre");
  });
});

describe("verdictHeadline", () => {
  it("answers when, what and how often in one sentence", () => {
    expect(verdictHeadline(incident({}), now)).toBe("Hier à 02:13, QuizEngine a planté 40 fois.");
  });

  it("says « une fois » for a single occurrence", () => {
    expect(verdictHeadline(incident({ count: 1 }), now)).toMatch(/a planté une fois\.$/);
  });

  it("reassures when there is no error", () => {
    expect(verdictHeadline(undefined, now)).toMatch(/^Rien à signaler/);
  });
});

describe("worstIncident", () => {
  it("picks the most frequent error, ignoring warnings", () => {
    const list = [
      incident({ fingerprint: "a", level: "warning", count: 99 }),
      incident({ fingerprint: "b", count: 3 }),
      incident({ fingerprint: "c", count: 40 }),
    ];
    expect(worstIncident(list)?.fingerprint).toBe("c");
  });

  it("returns undefined when there are only warnings", () => {
    expect(worstIncident([incident({ level: "warning" })])).toBeUndefined();
  });
});
