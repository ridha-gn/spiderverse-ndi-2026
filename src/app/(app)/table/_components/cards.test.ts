import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tableCards } from "../_lib/data/deck";
import { GameCard, classOf } from "./Cards";

const deck = tableCards();
const real = deck.find((c) => c.kind === "reel")!;
const imagined = deck.find((c) => c.kind === "futur")!;

describe("the casino's cards", () => {
  it("name their period on the face", () => {
    expect(classOf({ kind: "reel" })).toBe("Fait réel · 2006–2026");
    expect(classOf({ kind: "futur" })).toBe("Souvenir du futur — imaginé · 2027–2046");
  });

  it("show their zellige back face down, and nothing of the answer", () => {
    for (const card of [real, imagined]) {
      const html = renderToStaticMarkup(createElement(GameCard, { card, revealed: false }));
      expect(html).toContain('data-face="dos"');
      expect(html).not.toContain("Fait réel");
      expect(html).not.toContain("Souvenir du futur");
      expect(html).not.toContain(String(card.year));
    }
  });

  it("show their period once turned over", () => {
    expect(renderToStaticMarkup(createElement(GameCard, { card: real, revealed: true }))).toContain("Fait réel · 2006–2026");
    expect(renderToStaticMarkup(createElement(GameCard, { card: imagined, revealed: true }))).toContain("Souvenir du futur — imaginé · 2027–2046");
  });
});
