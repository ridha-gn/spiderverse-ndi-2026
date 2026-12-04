import { describe, expect, it } from "vitest";
import { DECOR, DECOR_IDS } from "./decor";

describe("the security room's decoration: every object says something", () => {
  it("has a title and a text for each object", () => {
    expect(DECOR_IDS.length).toBe(13);
    for (const id of DECOR_IDS) {
      expect(DECOR[id].name.length, id).toBeGreaterThan(2);
      expect(DECOR[id].title.length, id).toBeGreaterThan(2);
      expect(DECOR[id].text.length, id).toBeGreaterThan(20);
    }
  });

  it("writes French with a non-breaking space before : ; ! ?", () => {
    for (const id of DECOR_IDS) expect(`${DECOR[id].title} ${DECOR[id].text}`, id).not.toMatch(/ [:;!?]/);
  });

  it("never gives a code-like value", () => {
    for (const id of DECOR_IDS) expect(DECOR[id].text, id).not.toMatch(/\d{6}|SK-[0-9A-F]|203\.0\.113/);
  });

  it("keeps the way back to the balcony and the snacks (they lengthen the slide, a museum move) for the museum only", () => {
    expect(DECOR.balcony.museumOnly).toBe(true);
    expect(DECOR.snacks.museumOnly).toBe(true);
    expect(DECOR_IDS.filter((id) => DECOR[id].museumOnly)).toEqual(["snacks", "balcony"]);
    expect(DECOR.snacks.verb).toBe("Manger un en-cas");
  });
});
