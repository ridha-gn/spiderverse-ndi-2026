import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hintTexts } from "./server/hints";

// The secret key, the answers, the hints and the fake portal's pages live in _lib/server/ and must stay on
// the server. A file that runs in the browser may only borrow their types, which vanish when built.

const SRC = join(process.cwd(), "src");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
const all = files(SRC);
const read = (file: string) => readFileSync(file, "utf8");
const runtimeImports = (text: string) => text.match(/^import (?!type )[^;]*from "[^"]*";/gm) ?? [];

/** Files that reach the browser: client components, and the plain modules the game's client code uses. */
const browserFiles = all.filter((file) => {
  const text = read(file);
  return /^["']use client["']/.test(text) || /cyber-escape[\\/]_lib[\\/](game|client|sound)\.ts$/.test(file);
});

describe("what reaches the browser", () => {
  it("never imports the game's server code", () => {
    expect(browserFiles.length).toBeGreaterThan(10);
    for (const file of browserFiles) {
      for (const line of runtimeImports(read(file))) expect(line, file).not.toMatch(/_lib\/server\//);
    }
  });

  it("never contains a hint text: they are sent only once asked for", () => {
    const hints = Object.values(hintTexts()).flat();
    for (const file of browserFiles) {
      const text = read(file);
      for (const hint of hints) expect(text.includes(hint.slice(0, 40)), file).toBe(false);
    }
  });

  // CLAUDE.md §3: three.js is allowed in the immersive visit and in the logs login scene only.
  it("keeps three.js inside the immersive visit and the logs login scene", () => {
    for (const file of all) {
      if (/[\\/]immersion[\\/]/.test(file) || /[\\/]admin[\\/]logs[\\/]connexion[\\/]_three[\\/]/.test(file)) continue;
      for (const line of runtimeImports(read(file))) expect(line, file).not.toMatch(/from "three/);
    }
  });
});
