import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LevelLine } from "../../_components/Level";
import { LEVELS, levelLabel, levelOf, mastered } from "./levels";

const arms = (n: number, record = { right: 3, wrong: 0 }) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`salle-${i}:${i % 2 ? "futur" : "reel"}`, record]));

describe("the five learning levels", () => {
  it("are five, from Débutant to Maître du temps, two kinds of card apart", () => {
    expect(LEVELS.map((l) => l.name)).toEqual(["Débutant", "Curieux", "Explorateur", "Expert", "Maître du temps"]);
    expect(LEVELS.map((l) => l.from)).toEqual([0, 2, 4, 6, 8]);
  });

  it("start at Débutant, with two kinds of card to master for the next", () => {
    expect(levelOf({})).toEqual({ level: 1, name: "Débutant", mastered: 0, next: { name: "Curieux", need: 2 } });
  });

  it("count a kind as mastered only after three answers, with few mistakes", () => {
    expect(mastered({ "a:reel": { right: 3, wrong: 0 } })).toEqual(["a:reel"]);
    expect(mastered({ "a:reel": { right: 2, wrong: 0 } })).toEqual([]); // seen twice only
    expect(mastered({ "a:reel": { right: 3, wrong: 2 } })).toEqual([]); // estimated error 3/7 > 0.35
    expect(mastered({ "a:reel": { right: 6, wrong: 2 } })).toEqual(["a:reel"]); // 3/10 ≤ 0.35
  });

  it("climb with the kinds mastered, up to Maître du temps", () => {
    expect(levelOf(arms(3)).level).toBe(2);
    expect(levelOf(arms(3)).next).toEqual({ name: "Explorateur", need: 1 });
    expect(levelOf(arms(7)).name).toBe("Expert");
    expect(levelOf(arms(8))).toEqual({ level: 5, name: "Maître du temps", mastered: 8, next: null });
    expect(levelOf(arms(10)).level).toBe(5);
  });

  it("read « Niveau 2 · Curieux »", () => {
    expect(levelLabel(levelOf(arms(2)))).toBe("Niveau 2 · Curieux");
  });

  it("show beside the casino's title", () => {
    const html = renderToStaticMarkup(createElement(LevelLine, { memory: {} }));
    expect(html).toContain("Niveau 1 · Débutant");
  });
});
