import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnergyMeter } from "./EnergyMeter";

describe("EnergyMeter", () => {
  it("shows the coffee's energy as a labelled meter, with the speed it gives", () => {
    const html = renderToStaticMarkup(createElement(EnergyMeter, { energy: 50 }));
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain("Énergie");
    expect(html).toContain("vitesse ×\u00a01,4");
  });

  it("says the energy is gone once it reaches zero", () => {
    expect(renderToStaticMarkup(createElement(EnergyMeter, { energy: 0 }))).toContain("à plat");
  });
});
