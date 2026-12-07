import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, policyText, securityHeaders } from "./security-headers";

const header = (dev: boolean, key: string) => securityHeaders(dev).find((entry) => entry.key === key)?.value ?? "";

describe("the security headers", () => {
  it("send every header a scanner looks for", () => {
    expect(securityHeaders(false).map((entry) => entry.key)).toEqual([
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
  });

  it("close what the site never uses, and allow eval only in development", () => {
    const policy = header(false, "Content-Security-Policy");
    for (const directive of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "connect-src 'self' blob:"]) {
      expect(policy).toContain(directive);
    }
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toMatch(/\*|https?:/); // no wildcard, no outside site
    expect(header(true, "Content-Security-Policy")).toContain("'unsafe-eval'");
    expect(policyText(contentSecurityPolicy(false)).split("; ")).toHaveLength(contentSecurityPolicy(false).length);
  });

  it("keep full screen and the microphone for our own pages (the 3D visit) and refuse the camera and the location", () => {
    const permissions = header(false, "Permissions-Policy");
    expect(permissions).toContain("fullscreen=(self)");
    for (const feature of ["camera=()", "microphone=(self)", "geolocation=()"]) expect(permissions).toContain(feature);
  });

  it("publish a security.txt that is still valid and says where to report", () => {
    const text = readFileSync(join(process.cwd(), "public/.well-known/security.txt"), "utf8");
    const field = (name: string) => new RegExp(`^${name}: (.+)$`, "m").exec(text)?.[1];
    expect(field("Contact")).toMatch(/^https:\/\//);
    const expires = Date.parse(field("Expires") ?? "");
    expect(expires).toBeGreaterThan(Date.now());
    expect(expires - Date.now()).toBeLessThan(366 * 24 * 3600 * 1000); // RFC 9116: less than a year ahead
    expect(field("Canonical")).toBe("https://spiderverse-ndi.xyz/.well-known/security.txt");
  });
});
