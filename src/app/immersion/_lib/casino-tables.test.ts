import { describe, expect, it } from "vitest";
import { emptyDice, record } from "../../(app)/table/_lib/games/dice";
import { DICE_IDLE_FACES, DICE_KEYS, DICE_START_FOCUS, canFill, controlIntent, diceControls, diceKey, diceRefusedScreen, diceScreen, diceWords, fillScreen, playsOnTable, restingFaces } from "./casino-tables";

describe("the casino tables", () => {
  it("plays the dice, the roulette and the jackpot on their tables; every other station keeps its panel", () => {
    expect(playsOnTable("des")).toBe(true);
    expect(playsOnTable("roulette")).toBe(true);
    expect(playsOnTable("jackpot")).toBe(true);
    for (const id of ["roue", "poker", "nova", "collection", "progression", "de-dore"] as const) expect(playsOnTable(id)).toBe(false);
    // The poker is played at its table on a computer only; the other stations keep their panel there too.
    expect(playsOnTable("poker", true)).toBe(true);
    for (const id of ["roue", "nova", "collection", "progression", "de-dore"] as const) expect(playsOnTable(id, true)).toBe(false);
    expect(playsOnTable("des", true)).toBe(true);
  });
  it("lists the dice controls in order, the count pressed, the throws off while busy", () => {
    const free = diceControls(2, false);
    expect(free.map((c) => c.id)).toEqual(["un-de", "deux-des", "x1", "x10", "x100"]);
    expect(free.map((c) => c.label)).toEqual(["Un dé", "Deux dés", "Lancer une fois", "Lancer 10 fois", "Lancer 100 fois"]);
    // The short labels are the ones written on the plates and chips in the room.
    expect(free.map((c) => c.short)).toEqual(["1\u00a0dé", "2\u00a0dés", "×1", "×10", "×100"]);
    // A button's name starts with what it shows (WCAG 2.5.3): the plates are named by it alone, the chips add their words.
    expect(free.map((c) => (c.detail ? `${c.short} — ${c.detail}` : c.short)).slice(2)).toEqual(["×1 — Lancer une fois", "×10 — Lancer 10 fois", "×100 — Lancer 100 fois"]);
    expect(free.slice(0, 2).map((c) => c.detail)).toEqual([null, null]);
    expect(free.map((c) => c.pressed)).toEqual([false, true, null, null, null]);
    expect(free.some((c) => c.disabled)).toBe(false);
    expect(diceControls(2, true).every((c) => c.disabled)).toBe(true);
    expect(DICE_START_FOCUS).toBe("x1");
  });
  it("maps the keys", () => {
    expect(diceKey("Digit1")).toEqual({ type: "dice", dice: 1 });
    expect(diceKey("Numpad2")).toEqual({ type: "dice", dice: 2 });
    expect(diceKey("KeyT")).toEqual({ type: "throw", rolls: 10 });
    expect(diceKey("KeyC")).toEqual({ type: "throw", rolls: 100 });
    expect(diceKey("ArrowLeft")).toEqual({ type: "move", by: -1 });
    expect(diceKey("ArrowRight")).toEqual({ type: "move", by: 1 });
    for (const code of ["Space", "Enter", "NumpadEnter"]) expect(diceKey(code)).toEqual({ type: "activate" });
    expect(diceKey("KeyE")).toBeNull(); // E belongs to the visit: it leaves the table
  });
  it("turns a control into its intent", () => {
    expect(controlIntent("un-de")).toEqual({ type: "dice", dice: 1 });
    expect(controlIntent("deux-des")).toEqual({ type: "dice", dice: 2 });
    expect(controlIntent("x1")).toEqual({ type: "throw", rolls: 1 });
    expect(controlIntent("x10")).toEqual({ type: "throw", rolls: 10 });
    expect(controlIntent("x100")).toEqual({ type: "throw", rolls: 100 });
  });
  it("says « Lancez les dés » before the first throw, and for a save without faces", () => {
    expect(diceScreen(emptyDice(), 2, null).big).toBe("Lancez les dés");
    expect(diceScreen(emptyDice(), 2, null).throws).toBe("Aucun lancer");
    expect(diceWords(emptyDice(), 2, null)).toBe("Deux dés. Aucun lancer pour l’instant.");
    const stats = record(emptyDice(), 2, [7]);
    expect(diceScreen(stats, 2, { dice: 2, results: [7] }).big).toBe("Total 7");
    expect(diceScreen(record(emptyDice(), 1, [5]), 1, { dice: 1, results: [5], faces: [5] }).big).toBe("5");
  });
  it("shows the last throw and the counts of the chosen number of dice", () => {
    const stats = record(record(emptyDice(), 1, [5, 5, 2]), 2, [7]);
    const two = diceScreen(stats, 2, { dice: 2, results: [7], faces: [4, 3] });
    expect(two.title).toBe("Dés du Futur");
    expect(two.big).toBe("4 + 3 = 7");
    expect(two.values).toHaveLength(11);
    expect(two.throws).toBe("1 lancer");
    expect(diceWords(stats, 2, { dice: 2, results: [7], faces: [4, 3] })).toMatch(/^Deux dés\. 1 lancer\. Dernier lancer\u00a0: 4 et 3, total 7\. /);
    const one = diceScreen(stats, 1, { dice: 2, results: [7], faces: [4, 3] });
    expect(one.values).toHaveLength(6);
    expect(one.throws).toBe("3 lancers");
    expect(one.big).toBe("Lancez les dés"); // the last throw was with two dice
    expect(diceWords(stats, 1, { dice: 2, results: [7], faces: [4, 3] })).toMatch(/^Un dé\. 3 lancers\. (?!Dernier)/);
  });
  it("writes French with non-breaking spaces before : ; ! ?", () => {
    for (const text of [DICE_KEYS, diceWords(record(emptyDice(), 1, [5]), 1, { dice: 1, results: [5], faces: [5] })]) {
      expect(text).not.toMatch(/ [:;!?]/);
    }
    expect(DICE_KEYS).toContain("1 / 2\u00a0:");
    // Entrée and Espace play the lit control (they throw only when a chip is lit).
    expect(DICE_KEYS).toContain("Entrée / Espace\u00a0: jouer");
    expect(DICE_KEYS).not.toContain("lancer");
  });
  it("rests the dice on the last throw, even from an old save without faces", () => {
    expect(restingFaces(null)).toBeNull();
    expect(restingFaces({ dice: 2, results: [7], faces: [4, 3] })).toEqual([4, 3]);
    // One die: the server's result is its face.
    expect(restingFaces({ dice: 1, results: [2, 4] })).toEqual([4]);
    // Two dice: the idle faces when they make the total, else the first pair a ≤ b that does.
    expect(DICE_IDLE_FACES[0] + DICE_IDLE_FACES[1]).toBe(8);
    expect(restingFaces({ dice: 2, results: [3, 8] })).toEqual([5, 3]);
    expect(restingFaces({ dice: 2, results: [7] })).toEqual([1, 6]);
    expect(restingFaces({ dice: 2, results: [2] })).toEqual([1, 1]);
    expect(restingFaces({ dice: 2, results: [12] })).toEqual([6, 6]);
    expect(restingFaces({ dice: 2, results: [11] })).toEqual([5, 6]);
    for (let sum = 2; sum <= 12; sum++) {
      const faces = restingFaces({ dice: 2, results: [sum] }) ?? [];
      expect(faces).toHaveLength(2);
      expect(faces[0] + faces[1]).toBe(sum);
      for (const f of faces) expect(f >= 1 && f <= 6).toBe(true);
    }
    expect(restingFaces({ dice: 2, results: [] })).toBeNull();
  });
  it("shows a refused move on the screen: « Mise refusée », the number of dice, the server's message; the bars unchanged", () => {
    const stats = record(emptyDice(), 2, [7, 8]);
    const last = { dice: 2 as const, results: [8], faces: [3, 5] };
    const normal = diceScreen(stats, 2, last);
    const message = "Le casino ne répond pas : vérifiez votre connexion, puis réessayez.";
    const refused = diceRefusedScreen(stats, 2, last, message);
    expect(refused.title).toBe("Dés du Futur");
    expect(refused.big).toBe("Mise refusée");
    expect(refused.throws).toBe("Deux dés");
    expect(refused.lesson).toBe(message);
    expect(refused.counts).toEqual(normal.counts);
    expect(refused.observed).toEqual(normal.observed);
    expect(canFill(normal, refused)).toBe(false);
    expect(diceRefusedScreen(stats, 1, last, message).throws).toBe("Un dé");
  });
  it("fills the histogram from the old counts to the new ones", () => {
    const before = record(emptyDice(), 2, [7, 7, 8, 2]);
    const after = record(before, 2, [7, 12, 12, 12]);
    const from = diceScreen(before, 2, { dice: 2, results: [2], faces: [1, 1] });
    const to = diceScreen(after, 2, { dice: 2, results: [12], faces: [6, 6] });
    expect(to.counts).toEqual(after.two);
    expect(canFill(from, to)).toBe(true);
    expect(canFill(to, to)).toBe(false);
    // t = 0: the old bars, but already the new result and lesson.
    const start = fillScreen(from, to, 0);
    expect(start.counts).toEqual(from.counts);
    expect(start.observed).toEqual(from.observed);
    expect(start.big).toBe(to.big);
    expect(start.lesson).toBe(to.lesson);
    // t = 0.5: halfway, in whole throws (7: 2 → 3 is 2.5, rounded to 3; 12: 0 → 3 is 1.5, rounded to 2).
    const half = fillScreen(from, to, 0.5);
    expect(half.counts[7 - 2]).toBe(3);
    expect(half.counts[12 - 2]).toBe(2);
    expect(half.counts.every(Number.isInteger)).toBe(true);
    const n = half.counts.reduce((a, b) => a + b, 0);
    expect(half.observed.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(half.observed[12 - 2]).toBeCloseTo(2 / n, 9);
    expect(half.big).toBe(to.big);
    // t = 1: the new screen itself.
    expect(fillScreen(from, to, 1)).toBe(to);
    // Another number of dice: no fill, the new screen at once.
    const one = diceScreen(record(emptyDice(), 1, [3]), 1, { dice: 1, results: [3], faces: [3] });
    expect(canFill(from, one)).toBe(false);
    expect(fillScreen(from, one, 0.3)).toBe(one);
  });
});
