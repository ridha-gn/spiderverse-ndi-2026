import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GLASS, LEVEL_COLOR, TOILE, contrast, mix } from "./theme";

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

describe("mix", () => {
  it("composites a colour over another at an opacity", () => {
    const grey = mix("#FFFFFF", "#000000", 0.5);
    for (const i of [1, 3, 5]) expect(Math.abs(parseInt(grey.slice(i, i + 2), 16) - 128)).toBeLessThanOrEqual(1);
    expect(mix("#DCE1FF", "#11152A", 1).toUpperCase()).toBe("#DCE1FF");
    expect(mix("#DCE1FF", "#11152A", 0).toUpperCase()).toBe("#11152A");
  });
});

describe("glass panels", () => {
  const texts = ["silk", "mist", "bug", "warning", "glow", "crema"] as const;
  // The login card sits on the page colour; board panels may sit on the backdrop's brightest line.
  const grounds = {
    "login card on night": mix(TOILE.panel, TOILE.night, GLASS.card),
    "board panel on a backdrop thread": mix(TOILE.panel, TOILE.thread, GLASS.panel),
  };
  for (const text of texts) {
    for (const [name, ground] of Object.entries(grounds)) {
      it(`${text} is readable on the ${name}`, () => {
        expect(contrast(TOILE[text], ground)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("uses the GLASS opacities in globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const alpha = (cls: string) => {
      const block = css.match(new RegExp(String.raw`\.${cls}\s*\{([^}]*)\}`))?.[1] ?? "";
      const pct = block.match(/color-mix\(in srgb, var\(--color-panel\) (\d+)%, transparent\)/)?.[1];
      return pct ? Number(pct) / 100 : undefined;
    };
    expect(alpha("logs-glass")).toBe(GLASS.panel);
    expect(alpha("logs-glass-card")).toBe(GLASS.card);
  });

  it("keeps the backdrop from under text: text areas sit on solid night, the web shows only around them", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const solid = css.match(/\.logs-solid\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(solid).toMatch(/background-color:\s*var\(--color-night\)/);
    expect(solid).toMatch(/background-clip:\s*content-box/);
    const dir = join(process.cwd(), "src/app/admin/logs/(protected)");
    for (const file of ["page.tsx", "scenario/page.tsx", "[incidentId]/page.tsx"]) {
      const mains = readFileSync(join(dir, file), "utf8").match(/<main [^>]*>/g) ?? [];
      expect(mains.length, file).toBeGreaterThan(0);
      for (const main of mains) expect(main, file).toContain("logs-solid");
    }
    const layout = readFileSync(join(dir, "layout.tsx"), "utf8");
    expect(layout.match(/logs-solid/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });
});
