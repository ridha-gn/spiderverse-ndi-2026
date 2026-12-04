import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LEVEL_COLOR, TOILE, contrast } from "./theme";

describe("contrast", () => {
  it("follows the WCAG ratio", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 2);
    expect(contrast("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
    expect(contrast("#FFFFFF", "#777777")).toBeCloseTo(4.48, 1);
  });
});

describe("Toile palette", () => {
  const texts = ["silk", "mist", "bug", "warning", "glow", "crema"] as const;
  const grounds = ["night", "panel", "raised"] as const;

  for (const text of texts) {
    for (const ground of grounds) {
      it(`${text} is readable on ${ground}`, () => {
        expect(contrast(TOILE[text], TOILE[ground])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("gives each level its signal colour", () => {
    expect(LEVEL_COLOR).toEqual({ error: TOILE.bug, warning: TOILE.warning, info: TOILE.glow });
  });

  it("leaves .theme-toile alone: Cyber Escape and the 3D visit share it and keep their look", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const shared = css.match(/\.theme-toile\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(shared).not.toMatch(/--color-/);
  });

  it("is declared in the logs-only .theme-logs block of globals.css, value for value", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const block = css.match(/\.theme-logs\s*\{([^}]*)\}/)?.[1] ?? "";
    for (const [name, hex] of Object.entries(TOILE)) {
      const declared = block.match(new RegExp(String.raw`--color-${name}:\s*(#[0-9a-fA-F]{6})\s*;`))?.[1];
      expect(declared?.toLowerCase(), name).toBe(hex.toLowerCase());
    }
  });
});
