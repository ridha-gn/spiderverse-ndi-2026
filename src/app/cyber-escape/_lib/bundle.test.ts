import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The answers (answers.ts) and the pages of the pretend portal (intranet.ts) must stay on the
// server. A file that runs in the browser may only borrow their types, which vanish when built.

const ROOT = join(process.cwd(), "src/app/cyber-escape");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts") ? [join(dir, entry.name)] : [],
  );

describe("what reaches the browser", () => {
  it("never includes the answers or the portal's pages", () => {
    const SERVER_ONLY = ["answers.ts", "intranet.ts"];
    const checked = files(ROOT).filter((file) => !SERVER_ONLY.some((name) => file.endsWith(name)));
    expect(checked.length).toBeGreaterThan(3);
    for (const file of checked) {
      const imports = readFileSync(file, "utf8").match(/^import (?!type )[^;]*from "[^"]*";/gm) ?? [];
      for (const line of imports) expect(line, file).not.toMatch(/\/(answers|intranet)"/);
    }
  });
});
