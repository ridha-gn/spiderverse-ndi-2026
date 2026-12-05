import { describe, expect, it } from "vitest";
import { NAME_MAX, VISITOR_ALPHABET, checkName, newVisitorCode, normaliseCode } from "./visitor";

const flat = (text: string) => text.replace(/ /g, " ");
const FORMAT = /^V-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

describe("the visitor ID", () => {
  it("uses 32 characters that cannot be misread", () => {
    expect(VISITOR_ALPHABET).toHaveLength(32);
    expect(new Set(VISITOR_ALPHABET).size).toBe(32);
    expect(VISITOR_ALPHABET).not.toMatch(/[01IO]/);
  });

  it("is written V-XXXX-XXXX", () => {
    expect(newVisitorCode()).toMatch(FORMAT);
    expect(newVisitorCode((n) => new Uint8Array(n))).toBe("V-2222-2222");
    expect(newVisitorCode((n) => new Uint8Array(n).fill(31))).toBe("V-ZZZZ-ZZZZ");
  });

  it("is drawn at random", () => {
    const codes = new Set(Array.from({ length: 1000 }, () => newVisitorCode()));
    expect(codes.size).toBe(1000);
  });

  it("forgives how people type it", () => {
    for (const typed of ["v-7k4q-2p9x", "7K4Q2P9X", " V 7K4Q 2P9X ", "v7k4q-2p9x", "V-7K4Q-2P9X"]) {
      expect(normaliseCode(typed)).toEqual({ ok: true, code: "V-7K4Q-2P9X" });
    }
  });

  it("says why a typed ID cannot be one", () => {
    const error = (typed: string) => {
      const result = normaliseCode(typed);
      return result.ok ? null : flat(result.error);
    };
    expect(error("V-7K4Q-2P9O")).toBe("Les numéros ne contiennent ni 0, ni 1, ni I, ni O.");
    expect(error("V-1K4Q-2P9X")).toBe("Les numéros ne contiennent ni 0, ni 1, ni I, ni O.");
    expect(error("V-7K4Q")).toBe("Un numéro de visiteur s’écrit comme V-7K4Q-2P9X.");
    expect(error("")).toBe("Un numéro de visiteur s’écrit comme V-7K4Q-2P9X.");
    expect(error("V-7K4Q-2P9X!")).toBe("Un numéro de visiteur s’écrit comme V-7K4Q-2P9X.");
  });
});

describe("the visitor's name", () => {
  it("is trimmed and kept as typed", () => {
    expect(checkName("  Lina ")).toEqual({ ok: true, name: "Lina" });
    expect(checkName("Zoé   L’Hôte")).toEqual({ ok: true, name: "Zoé L’Hôte" });
    for (const name of ["Jean-Pierre", "محمد", "A.", "O'Neil"]) expect(checkName(name)).toEqual({ ok: true, name });
  });

  it("is refused, with a reason, when empty, too long or not made of letters", () => {
    const error = (typed: string) => {
      const result = checkName(typed);
      return result.ok ? null : flat(result.error);
    };
    expect(NAME_MAX).toBe(24);
    expect(error("")).toBe("Écrivez un prénom ou un pseudonyme.");
    expect(error("   ")).toBe("Écrivez un prénom ou un pseudonyme.");
    expect(error("a".repeat(25))).toBe("24 caractères au plus, s’il vous plaît.");
    expect(checkName("a".repeat(24)).ok).toBe(true);
    for (const typed of ["<script>", "Lina😀", "Lina2", "-Lina"]) {
      expect(error(typed)).toBe("Seulement des lettres, des espaces, des tirets et des apostrophes.");
    }
  });
});
