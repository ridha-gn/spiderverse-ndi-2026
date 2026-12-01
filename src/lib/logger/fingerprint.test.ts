import { describe, expect, it } from "vitest";
import { fingerprint, normalizeMessage } from "./fingerprint";

describe("normalizeMessage", () => {
  it("replaces numbers, ids, hex and emails so repeats look identical", () => {
    expect(normalizeMessage("Timeout after 3012 ms for user 42")).toBe("Timeout after <n> ms for user <n>");
    expect(normalizeMessage("Row 9b2f6c1e-1d2a-4c3b-9a8f-0123456789ab missing")).toBe("Row <id> missing");
    expect(normalizeMessage("Hash deadbeefcafe1234 invalid")).toBe("Hash <hex> invalid");
    expect(normalizeMessage("Mail to jane.doe@example.org bounced")).toBe("Mail to <email> bounced");
  });

  it("collapses whitespace and caps the length", () => {
    expect(normalizeMessage("  a \n\t b  ")).toBe("a b");
    expect(normalizeMessage("x".repeat(2000))).toHaveLength(500);
  });

  it("keeps words that tell different bugs apart", () => {
    expect(normalizeMessage("Cannot read properties of undefined (reading 'lat')")).toContain("'lat'");
  });
});

describe("fingerprint", () => {
  it("groups the same error even when numbers differ", () => {
    expect(fingerprint("API /scores", "Délai dépassé : 3012 ms")).toBe(fingerprint("API /scores", "Délai dépassé : 10000 ms"));
  });

  it("separates the same message in different components", () => {
    expect(fingerprint("API /scores", "Erreur")).not.toBe(fingerprint("API /questions", "Erreur"));
  });

  it("ignores component case and surrounding spaces", () => {
    expect(fingerprint(" QuizEngine ", "Boom")).toBe(fingerprint("quizengine", "Boom"));
  });

  it("is a 16-char hex id (used in /admin/logs/[incidentId])", () => {
    expect(fingerprint("A", "B")).toMatch(/^[0-9a-f]{16}$/);
  });
});
