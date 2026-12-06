import { describe, expect, it } from "vitest";
import { diagnose } from "@/lib/logger/diagnose";
import { DEPARTURE, VARIANTS, findVariant } from "./scenario-data";

const hhmm = ([h, m]: [number, number]) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

describe.each(VARIANTS.map((v) => [v.key, v] as const))("scenario variant %s", (_key, v) => {
  it("offers the crash time as one of the time answers", () => {
    expect(v.questions.time.map((o) => o.value)).toContain(hhmm(v.crash.at));
  });

  it("every time option is the start of a real incident (no invented times)", () => {
    const starts = [v.crash, ...v.noise].map((i) => hhmm(i.at));
    for (const o of v.questions.time) expect(starts).toContain(o.value);
  });

  it("offers the crash component, and every component option exists in the logs", () => {
    const components = [v.crash, ...v.noise].map((i) => i.component);
    expect(v.questions.component.map((o) => o.value)).toContain(v.crash.component);
    for (const o of v.questions.component) expect(components).toContain(o.value);
  });

  it("has the correct action among the options", () => {
    expect(v.questions.action.map((o) => o.value)).toContain(v.correctAction);
  });

  it("has three distinct options per question", () => {
    for (const options of Object.values(v.questions)) {
      expect(options).toHaveLength(3);
      expect(new Set(options.map((o) => o.value)).size).toBe(3);
    }
  });

  it("makes the crash the most frequent error (the hint says so)", () => {
    for (const n of v.noise.filter((i) => i.level === "error")) {
      expect(v.crash.occurrences).toBeGreaterThan(n.occurrences);
    }
    expect(v.crash.level).toBe("error");
  });

  it("is diagnosed with the cause the scenario expects", () => {
    expect(diagnose(v.crash.message, { cause: v.crash.cause }).key).toBe(v.crash.cause);
    expect(diagnose(v.crash.message).key).toBe(v.crash.cause);
  });

  it("crashes after the admin left at 15:45, as in the défi's story", () => {
    const minutes = ([h, m]: [number, number]) => h * 60 + m;
    expect(minutes(v.crash.at)).toBeGreaterThan(minutes(DEPARTURE));
  });

  it("never has more sessions than occurrences", () => {
    for (const i of [v.crash, ...v.noise]) expect(i.sessions).toBeLessThanOrEqual(i.occurrences);
  });
});

describe("findVariant", () => {
  it("finds by key and returns undefined otherwise", () => {
    expect(findVariant(VARIANTS[0].key)).toBe(VARIANTS[0]);
    expect(findVariant("nope")).toBeUndefined();
  });

  it("has unique keys", () => {
    expect(new Set(VARIANTS.map((v) => v.key)).size).toBe(VARIANTS.length);
  });
});
