// « Conforme by design »: the documents must say what the site really does. These tests read the source code
// and fail when the code stores or loads something that src/app/conforme/_lib/legal.ts does not declare.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { isRobot, pageOf, siteOf } from "./audience";
import { STORAGE, TEAM_COOKIES } from "./legal";
import { lastDays, memoryStore, parisDay } from "./server/store";

const SRC = join(process.cwd(), "src");

function sourceFiles(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles().map((path) => ({ path: relative(SRC, path).replaceAll("\\", "/"), text: readFileSync(path, "utf8") }));

describe("the privacy policy lists everything the site stores on the device", () => {
  const declared = new Set([...STORAGE, ...TEAM_COOKIES].map((item) => item.key));

  it("every localStorage / sessionStorage key in the code is declared", () => {
    const users = files.filter((f) => /\b(localStorage|sessionStorage)\b/.test(f.text) && !f.path.startsWith("app/conforme/"));
    const keys = users.flatMap((f) =>
      [...f.text.matchAll(/const (?:[A-Z_]*KEY|BALCONY) = "([a-z0-9-]+)"/g)].map((m) => ({ key: m[1], file: f.path })),
    );
    expect(keys.length).toBeGreaterThan(5);
    const missing = keys.filter((k) => !declared.has(k.key));
    expect(missing).toEqual([]);
  });

  it("every cookie the code sets is declared", () => {
    const cookies = files.flatMap((f) => [...f.text.matchAll(/(?:SESSION_COOKIE|SCENARIO_COOKIE) = "([a-z_]+)"/g)].map((m) => m[1]));
    expect(cookies.sort()).toEqual(["ndi_admin", "ndi_scenario"]);
    for (const name of cookies) expect(declared.has(name)).toBe(true);
    const cyber = files.find((f) => f.path === "app/cyber-escape/_lib/server/session.ts")!.text;
    expect(cyber).toContain('"__Host-cyber-escape"');
    expect(declared.has("__Host-cyber-escape")).toBe(true);
  });

  it("the error logger keeps nothing on the device (it would be a tracker)", () => {
    const logger = files.find((f) => f.path === "lib/logger/client.ts")!.text;
    expect(logger).not.toMatch(/\b(localStorage|sessionStorage|document\.cookie)\b/);
  });
});

describe("no third party is loaded by our pages", () => {
  it("no external script, iframe, embedded video or hosted font", () => {
    for (const f of files) {
      expect(f.text, f.path).not.toMatch(/<iframe|next\/script|<script\s+src=|youtube\.com\/embed|fonts\.googleapis|fonts\.gstatic|googletagmanager|google-analytics/);
    }
  });

  it("fonts come from next/font, which serves them from our own domain", () => {
    const layout = files.find((f) => f.path === "app/layout.tsx")!.text;
    expect(layout).toContain('from "next/font/google"');
  });
});

describe("audience: what is counted", () => {
  it("keeps only our pages, without query string", () => {
    expect(pageOf("/")).toBe("/");
    expect(pageOf("/salles/espace?x=1#a")).toBe("/salles/espace");
    expect(pageOf("/Table/Roulette/")).toBe("/table/roulette");
    expect(pageOf("/statistiques")).toBe("/statistiques");
    expect(pageOf("/interface")).toBe("/interface");
  });

  it("refuses the team's tools, unknown pages and free text", () => {
    for (const bad of ["/admin/logs", "/api/audience", "/terminal", "/achetez-ici", "/salles/<script>", "salles", "/a/b/c/d", 42, null, "/" + "x".repeat(200)]) {
      expect(pageOf(bad), String(bad)).toBeNull();
    }
  });

  it("names the site from the Host header, never from the visitor", () => {
    expect(siteOf("spiderverse-ndi.xyz")).toBe("musee");
    expect(siteOf("cyber-escape.spiderverse-ndi.xyz")).toBe("cyber-escape");
    expect(siteOf("interface.spiderverse-ndi.xyz")).toBe("interface");
    expect(siteOf("localhost:3000")).toBe("musee");
    expect(siteOf(null)).toBe("musee");
  });

  it("leaves robots out", () => {
    expect(isRobot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isRobot("curl/8.4.0")).toBe(true);
    expect(isRobot(null)).toBe(true);
    expect(isRobot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36")).toBe(false);
  });
});

describe("audience: the statistics", () => {
  it("count per day in Paris time, per page, and list the latest first", async () => {
    const store = memoryStore();
    const now = new Date("2026-12-04T10:00:00Z");
    await store.record({ at: new Date("2026-12-03T22:30:00Z"), site: "musee", path: "/" }); // 23:30 in Paris, 3 Dec
    await store.record({ at: new Date("2026-12-03T23:30:00Z"), site: "musee", path: "/billet" }); // 00:30 in Paris, 4 Dec
    await store.record({ at: new Date("2026-12-04T09:59:00Z"), site: "cyber-escape", path: "/mission" });
    await store.record({ at: new Date("2026-12-04T09:59:30Z"), site: "musee", path: "/billet" });
    const stats = await store.stats(now);
    expect(stats.total).toBe(4);
    expect(stats.today).toBe(3);
    expect(stats.week).toBe(4);
    expect(stats.days).toHaveLength(14);
    expect(stats.days.at(-1)).toEqual({ day: "2026-12-04", count: 3 });
    expect(stats.days.at(-2)).toEqual({ day: "2026-12-03", count: 1 });
    expect(stats.pages[0]).toEqual({ site: "musee", path: "/billet", count: 2 });
    expect(stats.latest[0].path).toBe("/billet");
    expect(stats.latest.map((h) => h.site)).toEqual(["musee", "cyber-escape", "musee", "musee"]);
  });

  it("stores no more than when, which site and which page", async () => {
    const store = memoryStore();
    await store.record({ at: new Date(), site: "musee", path: "/" });
    const [hit] = (await store.stats(new Date())).latest;
    expect(Object.keys(hit).sort()).toEqual(["at", "path", "site"]);
  });

  it("days are Paris days", () => {
    expect(parisDay(new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
    expect(lastDays(new Date("2026-12-04T10:00:00Z"))).toHaveLength(14);
  });
});
