import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { foldHours } from "../_lib/hours";
import { HourStrip } from "./HourStrip";

describe("HourStrip", () => {
  it("says « no occurrence » where everyone can see it when the period is empty", () => {
    const html = renderToStaticMarkup(createElement(HourStrip, { buckets: foldHours([]), caption: "sur 24 heures" }));
    expect(html).toMatch(/<p [^>]*class="(?![^"]*sr-only)[^"]*text-mist[^"]*"[^>]*>Aucune occurrence sur la période\.<\/p>/);
  });

  it("keeps the busiest-hour summary for screen readers when there are occurrences", () => {
    const html = renderToStaticMarkup(createElement(HourStrip, { buckets: foldHours([{ hour: 2, level: "error", n: 3 }]), caption: "sur 24 heures" }));
    expect(html).toContain("Heure la plus chargée");
    expect(html).not.toContain("Aucune occurrence");
  });
});
