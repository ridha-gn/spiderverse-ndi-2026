import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOGO_SVG } from "./logo-svg";

describe("logo", () => {
  it("favicon file src/app/icon.svg matches the logo source", () => {
    expect(readFileSync("src/app/icon.svg", "utf8")).toBe(LOGO_SVG);
  });

  it("is a self-contained square SVG", () => {
    expect(LOGO_SVG).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(LOGO_SVG).toContain('viewBox="0 0 64 64"');
    expect(LOGO_SVG).not.toMatch(/<script|href=|url\(/i);
  });
});
