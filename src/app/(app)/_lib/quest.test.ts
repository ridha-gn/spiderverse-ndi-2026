import { describe, expect, it } from "vitest";
import { CORE_LINES, LAST_MEMORY, NOTES, QUEST, STEPS, STEP_LABELS, archiveStatus, checkPin, notesOf, objective, parseSteps, withStep, type QuestStep } from "./quest";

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

describe("the end of the quest", () => {
  it("tells the ticket apart: nothing found, the archives found, the last memory restored", () => {
    expect(archiveStatus([])).toBe("hidden");
    expect(archiveStatus(["paper", "clue", "pin", "case", "card", "note2", "stairs", "door"])).toBe("hidden");
    expect(archiveStatus(["stairs", "door", "archives"])).toBe("found");
    expect(archiveStatus([...STEPS])).toBe("restored");
    // A memory without the room it is kept in cannot be on the ticket.
    expect(archiveStatus(["memory"])).toBe("hidden");
  });

  it("makes the core speak in four lines, and never shows the code", () => {
    expect(CORE_LINES).toHaveLength(4);
    for (const line of [...CORE_LINES, ...LAST_MEMORY.lines]) expect(line).not.toContain(QUEST.pin);
  });

  it("labels the last memory as imagined, in the last year of the museum", () => {
    expect(LAST_MEMORY.label).toBe("Souvenir du futur — imaginé");
    expect(LAST_MEMORY.year).toBe(2046);
    // French typography: a colon is never stuck to the word before it.
    for (const line of LAST_MEMORY.lines) expect(line).not.toMatch(/[^\u00a0\s]:| :/);
  });
});

describe("the sheet pinned beside the hidden panel", () => {
  it("says, word for word, that only ultraviolet light shows the way", () => {
    expect(NOTES.uvnote.lines).toEqual([
      "La lumière ordinaire ne vous montrera pas le chemin.",
      "Certaines traces ne peuvent être révélées qu’à la lumière ultraviolette.",
      "Suivez les empreintes sur les murs et les marques au sol.",
      "Ne perdez pas leur trace.",
    ]);
  });

  it("comes before the stairs in the story, and is kept in the journal once read", () => {
    expect(STEPS.indexOf("uvnote")).toBeLessThan(STEPS.indexOf("stairs"));
    expect(notesOf(["paper", "clue", "uvnote"]).map((note) => note.id)).toEqual(["paper", "uvnote"]);
  });

  it("only repeats what the sheet said", () => {
    expect(objective(["uvnote"])).toMatch(/ultraviolette/);
    expect(objective(["uvnote", "stairs"])).toMatch(/escalier/);
    expect(objective(["uvnote", "stairs"])).toMatch(/ultraviolette/);
    expect(objective(["paper", "clue", "pin", "case", "card", "note2", "uvnote", "stairs"])).toMatch(/porte.*ultraviolette/);
    // Before the stairs are open, the hint does not speak of following traces down there.
    expect(objective(["paper", "clue", "pin", "case", "card", "note2", "uvnote"])).not.toMatch(/Suivre/);
  });

  it("is forgotten when the quest starts again, like every other step", () => {
    expect(parseSteps(["uvnote", "stairs"])).toEqual(["uvnote", "stairs"]);
  });
});
