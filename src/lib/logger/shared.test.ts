import { describe, expect, it } from "vitest";
import {
  describeError,
  isLogLevel,
  readBreadcrumbHeader,
  sanitizeBreadcrumbs,
  sanitizeContext,
  truncate,
} from "./shared";

describe("truncate", () => {
  it("trims, rejects empty and non-strings", () => {
    expect(truncate("  hi  ", 10)).toBe("hi");
    expect(truncate("   ", 10)).toBeNull();
    expect(truncate(42, 10)).toBeNull();
    expect(truncate(undefined, 10)).toBeNull();
  });

  it("cuts long text with an ellipsis, within the limit", () => {
    const out = truncate("abcdefghij", 5);
    expect(out).toBe("abcd…");
    expect(out).toHaveLength(5);
  });
});

describe("isLogLevel", () => {
  it("accepts only error, warning and info", () => {
    expect(isLogLevel("error")).toBe(true);
    expect(isLogLevel("warning")).toBe(true);
    expect(isLogLevel("info")).toBe(true);
    expect(isLogLevel("fatal")).toBe(false);
    expect(isLogLevel(1)).toBe(false);
  });
});

describe("sanitizeBreadcrumbs", () => {
  const at = "2026-12-01T10:00:00.000Z";

  it("keeps only well-formed crumbs", () => {
    const out = sanitizeBreadcrumbs([
      { at, type: "page", label: "/" },
      { at, type: "hack", label: "x" },
      { at: "not a date", type: "click", label: "Commencer" },
      { at, type: "click", label: "" },
      null,
      "string",
      { at, type: "click", label: "Valider" },
    ]);
    expect(out).toEqual([
      { at, type: "page", label: "/" },
      { at, type: "click", label: "Valider" },
    ]);
  });

  it("keeps the last 10 and caps label length", () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ at, type: "click", label: `b${i}`.padEnd(500, "x") }));
    const out = sanitizeBreadcrumbs(many);
    expect(out).toHaveLength(10);
    expect(out?.[0].label.startsWith("b15")).toBe(true);
    expect(out?.[0].label.length).toBeLessThanOrEqual(120);
  });

  it("returns null for anything that is not a non-empty array", () => {
    expect(sanitizeBreadcrumbs("x")).toBeNull();
    expect(sanitizeBreadcrumbs([])).toBeNull();
    expect(sanitizeBreadcrumbs({ length: 3 })).toBeNull();
  });
});

describe("sanitizeContext", () => {
  it("accepts plain objects only", () => {
    expect(sanitizeContext({ a: 1 })).toEqual({ a: 1 });
    expect(sanitizeContext([1, 2])).toBeNull();
    expect(sanitizeContext("x")).toBeNull();
    expect(sanitizeContext(null)).toBeNull();
  });

  it("replaces oversized objects with a bounded preview", () => {
    const out = sanitizeContext({ big: "x".repeat(10_000) });
    expect(out?.truncated).toBe(true);
    expect(JSON.stringify(out).length).toBeLessThan(4200);
  });

  it("survives circular objects", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(sanitizeContext(circular)).toBeNull();
  });
});

describe("describeError", () => {
  it("reads Error instances", () => {
    const d = describeError(new TypeError("boom"));
    expect(d.message).toBe("boom");
    expect(d.name).toBe("TypeError");
    expect(d.stack).toBeTruthy();
  });

  it("puts a wrapped root cause first and keeps the wrapper", () => {
    const wrapped = new Error("Failed query: select 1\nparams:", { cause: new Error('relation "x" does not exist') });
    const d = describeError(wrapped);
    expect(d.message).toBe('relation "x" does not exist');
    expect(d.wrapper).toContain("Failed query");
  });

  it("handles strings, objects and unserialisable values", () => {
    expect(describeError("oops").message).toBe("oops");
    expect(describeError({ code: 7 }).message).toBe('{"code":7}');
    expect(describeError(undefined).message).toBe("undefined");
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(describeError(circular).message).toBe("[object Object]");
  });
});

describe("readBreadcrumbHeader", () => {
  it("decodes the header sent by trackingHeaders()", () => {
    const crumbs = [{ at: "2026-12-01T10:00:00.000Z", type: "click", label: "Déclencher une erreur" }];
    expect(readBreadcrumbHeader(encodeURIComponent(JSON.stringify(crumbs)))).toEqual(crumbs);
  });

  it("rejects missing, malformed and oversized headers", () => {
    expect(readBreadcrumbHeader(null)).toBeNull();
    expect(readBreadcrumbHeader("%E0%A4%A")).toBeNull();
    expect(readBreadcrumbHeader("{not json")).toBeNull();
    expect(readBreadcrumbHeader("a".repeat(5000))).toBeNull();
  });
});
