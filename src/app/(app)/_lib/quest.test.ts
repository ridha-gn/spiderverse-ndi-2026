import { describe, expect, it } from "vitest";
import { NOTES, QUEST, STEPS, STEP_LABELS, checkPin, notesOf, objective, parseSteps, withStep, type QuestStep } from "./quest";

describe("the secret quest's rules", () => {
  it("has one four-digit code", () => {
    expect(QUEST.pin).toMatch(/^\d{4}$/);
  });

  it("accepts the code and nothing else", () => {
    expect(checkPin(QUEST.pin)).toBe(true);
    expect(checkPin(QUEST.pin.split("").join(" "))).toBe(true);
    expect(checkPin("")).toBe(false);
    expect(checkPin("0000")).toBe(false);
    expect(checkPin(QUEST.pin.slice(0, 3))).toBe(false);
    expect(checkPin(`${QUEST.pin}1`)).toBe(false);
    expect(checkPin([...QUEST.pin].reverse().join(""))).toBe(false);
  });

  it("drops anything unknown or repeated from saved progress", () => {
    expect(parseSteps(null)).toEqual([]);
    expect(parseSteps("paper")).toEqual([]);
    expect(parseSteps({ paper: true })).toEqual([]);
    expect(parseSteps(["paper", "paper", 3, "nonsense", "card", null])).toEqual(["paper", "card"]);
  });

  it("adds a step once and keeps the order of discovery", () => {
    let steps: readonly QuestStep[] = [];
    steps = withStep(steps, "pin");
    steps = withStep(steps, "paper");
    expect(steps).toEqual(["pin", "paper"]);
    expect(withStep(steps, "pin")).toBe(steps);
  });

  it("gives back the papers the visitor holds, and only those", () => {
    expect(notesOf([])).toEqual([]);
    expect(notesOf(["pin", "paper"]).map((note) => note.id)).toEqual(["paper"]);
    expect(notesOf(["paper", "clue", "case", "note2"]).map((note) => note.id)).toEqual(["paper", "note2"]);
  });

  it("has a sentence for every step", () => {
    for (const step of STEPS) expect(STEP_LABELS[step].length).toBeGreaterThan(10);
  });

  it("never shows the code, in the papers or in the hints", () => {
    const texts = [...Object.values(NOTES).flatMap((note) => [note.title, ...note.lines]), ...Object.values(STEP_LABELS)];
    for (let count = 0; count <= STEPS.length; count += 1) {
      const hint = objective(STEPS.slice(0, count));
      if (hint) texts.push(hint);
    }
    for (const text of texts) expect(text).not.toContain(QUEST.pin);
  });

  it("says nothing before the first discovery, and nothing once the quest is finished", () => {
    expect(objective([])).toBeNull();
    expect(objective([...STEPS])).toBeNull();
  });

  it("does not name the room of the code before the visitor has read it", () => {
    // The first paper only speaks of an instrument: the hint must not say more.
    expect(objective(["paper", "clue"])).not.toMatch(/Salle|microscope/i);
    // The room under which the door is comes from the second paper, not before.
    expect(objective(["paper", "clue", "pin", "case", "card"])).not.toMatch(/Salle/);
    expect(objective(["paper", "clue", "pin", "case", "card", "note2"])).toMatch(/Salle Santé/);
  });

  it("says only what was seen when the hidden stairs are found by chance", () => {
    // Found before any paper: the stairs, and nothing about a door or a card.
    expect(objective(["stairs"])).toMatch(/escalier/);
    expect(objective(["stairs"])).not.toMatch(/porte|carte/i);
    // The stairs do not replace the hint of the paper the visitor is following.
    expect(objective(["stairs", "paper", "clue"])).toMatch(/instrument/);
    expect(objective(["paper", "clue", "pin", "case", "card", "note2", "stairs"])).toMatch(/porte/);
  });
});
