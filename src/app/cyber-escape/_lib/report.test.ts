import { describe, expect, it } from "vitest";
import { wrongInReport } from "./answers";
import { LOCK_IDS } from "./mission";
import { OPTION_IDS, REPORT, isReportAnswers, type OptionId } from "./report";

describe("the incident report", () => {
  it("looks back on the six locks in order, then asks for a recommendation", () => {
    expect(REPORT.map((item) => item.lock)).toEqual([...LOCK_IDS, null]);
    for (const item of REPORT) {
      expect(item.question.length, item.part).toBeGreaterThan(20);
      expect(item.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(item.options.map((option) => option.text)).size).toBe(OPTION_IDS.length);
    }
  });

  it("has exactly one right option per question, found without writing it here", () => {
    for (let question = 0; question < REPORT.length; question += 1) {
      const right = OPTION_IDS.filter((option) => {
        const answers = REPORT.map((_, at) => (at === question ? option : "a")) as OptionId[];
        return !wrongInReport(answers).includes(question);
      });
      expect(right, `question ${question + 1}`).toHaveLength(1);
    }
  });

  it("does not put the right options always in the same place", () => {
    const places = REPORT.map((_, question) =>
      OPTION_IDS.find((option) => !wrongInReport(REPORT.map((__, at) => (at === question ? option : "a")) as OptionId[]).includes(question)),
    );
    expect(new Set(places).size).toBeGreaterThan(2);
  });

  it("only takes a full set of answers", () => {
    expect(isReportAnswers(REPORT.map(() => "a"))).toBe(true);
    expect(isReportAnswers(REPORT.map(() => "e"))).toBe(false);
    expect(isReportAnswers(["a", "b"])).toBe(false);
    expect(isReportAnswers("abcdabc")).toBe(false);
    expect(isReportAnswers(null)).toBe(false);
    expect(wrongInReport([])).toHaveLength(REPORT.length);
  });
});
