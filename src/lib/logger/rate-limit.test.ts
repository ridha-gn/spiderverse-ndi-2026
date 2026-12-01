import { afterEach, describe, expect, it, vi } from "vitest";
import { allow, clientIp } from "./rate-limit";

afterEach(() => vi.useRealTimers());

describe("allow", () => {
  it("lets `limit` calls through per window, then blocks", () => {
    const key = `t-${Math.random()}`;
    for (let i = 0; i < 3; i += 1) expect(allow(key, 3, 60_000)).toBe(true);
    expect(allow(key, 3, 60_000)).toBe(false);
  });

  it("opens again when the window ends", () => {
    vi.useFakeTimers();
    const key = `t-${Math.random()}`;
    expect(allow(key, 1, 1000)).toBe(true);
    expect(allow(key, 1, 1000)).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(allow(key, 1, 1000)).toBe(true);
  });

  it("counts each key separately", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    expect(allow(a, 1, 60_000)).toBe(true);
    expect(allow(a, 1, 60_000)).toBe(false);
    expect(allow(b, 1, 60_000)).toBe(true);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for address", () => {
    const r = new Request("https://x.test", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientIp(r)).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip, then a constant", () => {
    expect(clientIp(new Request("https://x.test", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe("5.6.7.8");
    expect(clientIp(new Request("https://x.test"))).toBe("inconnu");
  });
});
