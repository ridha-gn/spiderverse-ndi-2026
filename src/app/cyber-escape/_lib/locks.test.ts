import { describe, expect, it } from "vitest";
import { isRight } from "./answers";
import { NAME_CELLS, readBadge } from "./badge";
import { CHECKER, CIPHER, FILE_BYTES, FILE_PROPERTIES, NETWORK_LOG, hexRows, isOutside, unshift, volume } from "./pieces";

// Each lock must be solvable from what the player is shown, by the reasoning
// its hints describe. These tests follow that reasoning and never spell an
// answer out, so the repository does not spoil the game.

describe("lock 2, the intercepted message", () => {
  it("reads as French at one shift, and the last word opens the lock", () => {
    const readable = Array.from({ length: 26 }, (_, shift) => unshift(CIPHER, shift)).filter((text) => text.includes("MOT DE PASSE"));
    expect(readable).toHaveLength(1);
    const word = /([A-Z]+)\.$/.exec(readable[0])?.[1] ?? "";
    expect(isRight("crypto", word)).toBe(true);
    expect(isRight("crypto", CIPHER)).toBe(false);
  });

  it("turns the wheel both ways and all the way round", () => {
    expect(unshift("ABC Z", 1)).toBe("ZAB Y");
    expect(unshift("ABC", 27)).toBe(unshift("ABC", 1));
    expect(unshift("ABC", -1)).toBe("BCD");
    expect(unshift("É’ :", 5)).toBe("É’ :");
  });
});

describe("lock 3, the suspect file", () => {
  it("hides the author in the properties but not in the raw bytes", () => {
    expect(FILE_PROPERTIES.find((property) => property.label === "Auteur")?.value).toBe("(effacé)");
    const text = hexRows(FILE_BYTES).map((row) => row.text).join("");
    const user = /C:\\Users\\([^\\]+)\\/.exec(text)?.[1] ?? "";
    expect(isRight("traces", user)).toBe(true);
    expect(isRight("traces", "Users")).toBe(false);
  });

  it("draws a hex viewer: offsets, two-digit bytes, dots for what is not text", () => {
    const rows = hexRows([0xff, 0x41, 0x00, 0x7e, 0x20, 0x7f, 0x42, 0x43, 0x44], 8);
    expect(rows.map((row) => row.offset)).toEqual(["0000", "0008"]);
    expect(rows[0].hex).toEqual(["ff", "41", "00", "7e", "20", "7f", "42", "43"]);
    expect(rows[0].text).toBe(".A.~ .BC");
    expect(rows[1].text).toBe("D");
  });
});

describe("lock 4, the leak", () => {
  it("has one museum machine sending a lot outside, and backups that stay inside", () => {
    const outside = NETWORK_LOG.filter((exchange) => isOutside(exchange.to));
    const biggest = [...outside].sort((a, b) => b.kb - a.kb)[0];
    expect(outside.filter((exchange) => exchange.kb > 10_000).every((exchange) => exchange.from === biggest.from)).toBe(true);
    // The biggest exchange of all is an internal backup: a decoy for whoever only sorts by size.
    const overall = [...NETWORK_LOG].sort((a, b) => b.kb - a.kb)[0];
    expect(isOutside(overall.to)).toBe(false);
    expect(isRight("reseau", biggest.from)).toBe(true);
    expect(isRight("reseau", biggest.fromName)).toBe(true);
    expect(isRight("reseau", overall.from)).toBe(false);
    expect(isRight("reseau", biggest.to)).toBe(false);
  });

  it("gives every row a unique time and writes volumes the French way", () => {
    expect(new Set(NETWORK_LOG.map((exchange) => exchange.time)).size).toBe(NETWORK_LOG.length);
    expect(volume(12)).toBe("12\u00a0Ko");
    expect(volume(2_300)).toBe("2,3\u00a0Mo");
    expect(volume(512_000)).toBe("512\u00a0Mo");
  });
});

describe("lock 5, the checker", () => {
  it("gives the password to whoever reads it backwards", () => {
    const key = JSON.parse(/const cle = (\[[^\]]*\]);/.exec(CHECKER)?.[1] ?? "[]") as number[];
    const less = Number(/\] - (\d+);/.exec(CHECKER)?.[1]);
    const word = key
      .map((_, i) => key[key.length - 1 - i] - less)
      .map((code) => String.fromCharCode(code))
      .join("");
    expect(word).toMatch(/^[a-z]+$/);
    expect(isRight("reverse", word)).toBe(true);
    expect(isRight("reverse", [...word].reverse().join(""))).toBe(false);
  });
});

describe("lock 6, the badge reader", () => {
  const name = "X".repeat(NAME_CELLS);

  it("keeps the visitor role for a name that fits", () => {
    const reading = readBadge(name);
    expect(reading.outcome).toBe("role");
    expect(reading.role).toBe("V");
    expect(reading.opens).toBe(false);
    expect(isRight("pwn", name)).toBe(false);
  });

  it("lets a ninth character overwrite the role", () => {
    expect(readBadge(`${name}G`).role).toBe("G");
    expect(readBadge(`${name}a`).opens).toBe(true);
    expect(isRight("pwn", `${name}A`)).toBe(true);
    // Capitals and spaces do not matter, as the reader says.
    expect(isRight("pwn", "xx xx xx xx a")).toBe(true);
  });

  it("crashes when the name runs past its memory, and reads nothing from an empty badge", () => {
    expect(readBadge(`${name}AA`).outcome).toBe("plante");
    expect(isRight("pwn", `${name}AA`)).toBe(false);
    expect(readBadge("   ").outcome).toBe("vide");
    expect(readBadge("abc").cells).toEqual(["A", "B", "C", "", "", "", "", "", "V"]);
  });
});
