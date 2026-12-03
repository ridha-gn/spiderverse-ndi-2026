import { describe, expect, it } from "vitest";
import { audienceStore } from "@/app/conforme/_lib/server/store";
import { POST } from "./route";

const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";

function visit(path: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("https://spiderverse-ndi.xyz/api/audience", {
      method: "POST",
      body: JSON.stringify({ path }),
      headers: { "sec-fetch-site": "same-origin", "user-agent": BROWSER, host: "spiderverse-ndi.xyz", "x-forwarded-for": "198.51.100.7", ...headers },
    }),
  );
}

const latest = async () => (await audienceStore().stats(new Date())).latest;

describe("POST /api/audience", () => {
  it("counts a page view: when, which site, which page — nothing else", async () => {
    const res = await visit("/salles/espace?utm=x");
    expect(res.status).toBe(204);
    const [hit] = await latest();
    expect(hit.path).toBe("/salles/espace");
    expect(hit.site).toBe("musee");
    expect(JSON.stringify(hit)).not.toContain("198.51.100.7");
    expect(JSON.stringify(hit)).not.toContain("Chrome");
  });

  it("names the subdomain from the Host header", async () => {
    await visit("/mission", { host: "cyber-escape.spiderverse-ndi.xyz", "x-forwarded-for": "198.51.100.8" });
    expect((await latest())[0]).toMatchObject({ site: "cyber-escape", path: "/mission" });
  });

  it("refuses requests from other sites", async () => {
    expect((await visit("/", { "sec-fetch-site": "cross-site" })).status).toBe(403);
  });

  it("does not count robots, the team's tools or unknown pages", async () => {
    const before = (await audienceStore().stats(new Date())).total;
    await visit("/", { "user-agent": "Googlebot/2.1", "x-forwarded-for": "198.51.100.9" });
    await visit("/admin/logs", { "x-forwarded-for": "198.51.100.9" });
    await visit("/publicite-gratuite", { "x-forwarded-for": "198.51.100.9" });
    expect((await audienceStore().stats(new Date())).total).toBe(before);
  });

  it("refuses bodies that are too large or not JSON", async () => {
    const big = await POST(new Request("https://spiderverse-ndi.xyz/api/audience", { method: "POST", body: "x".repeat(400), headers: { "user-agent": BROWSER } }));
    expect(big.status).toBe(413);
    const bad = await POST(new Request("https://spiderverse-ndi.xyz/api/audience", { method: "POST", body: "{", headers: { "user-agent": BROWSER, "x-forwarded-for": "198.51.100.10" } }));
    expect(bad.status).toBe(400);
  });

  it("slows down floods from one address", async () => {
    const statuses = [];
    for (let i = 0; i < 65; i++) statuses.push((await visit("/", { "x-forwarded-for": "198.51.100.66" })).status);
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
  });
});
