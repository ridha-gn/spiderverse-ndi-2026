import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HealthMeter } from "./HealthMeter";

describe("HealthMeter", () => {
  it("shows the snacks' health as a labelled meter, with how far a slide goes", () => {
    const html = renderToStaticMarkup(createElement(HealthMeter, { health: 100 }));
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-valuenow="100"');
    expect(html).toContain("Forme");
    expect(html).toContain("glissade × 3");
  });

  it("says the boost is over once it reaches zero", () => {
    expect(renderToStaticMarkup(createElement(HealthMeter, { health: 0 }))).toContain("normale");
  });
});
