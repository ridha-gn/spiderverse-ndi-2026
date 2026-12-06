import { describe, expect, it } from "vitest";
import { checkIn, choicesOf, forgetsSaved, lineOf, type CheckIn, type CheckInEvent } from "./check-in";

const LINA = { code: "V-7K4Q-2P9X", name: "Lina", level: 1, rooms: [], mvp: false };
const flat = (text: string) => text.replace(/ /g, " ");

/** Plays events from a state, as the visit would. */
const play = (from: CheckIn, ...events: CheckInEvent[]) => events.reduce(checkIn, from);

const IDLE: CheckIn = { step: "idle" };
const ASK: CheckIn = { step: "ask" };
const NAME: CheckIn = { step: "name", value: "", error: null };
const CODE: CheckIn = { step: "code", value: "", error: null };

describe("the check-in at the desk", () => {
  it("starts by asking, unless this device remembers a visitor ID", () => {
    expect(checkIn(IDLE, { type: "greet", saved: null })).toEqual(ASK);
    expect(checkIn(IDLE, { type: "greet", saved: "V-7K4Q-2P9X" })).toEqual({ step: "lookup", code: "V-7K4Q-2P9X" });
  });

  it("registers a first visit: a name, then a badge", () => {
    expect(checkIn(ASK, { type: "choose", id: "first" })).toEqual(NAME);
    expect(play(NAME, { type: "type", value: "Li" }, { type: "type", value: "Lina" })).toEqual({ step: "name", value: "Lina", error: null });
    expect(play(NAME, { type: "type", value: "  Lina " }, { type: "submit" })).toEqual({ step: "creating", name: "Lina" });
    expect(checkIn({ step: "creating", name: "Lina" }, { type: "created", visitor: LINA })).toEqual({ step: "badge", visitor: LINA, how: "new" });
  });

  it("explains a name it cannot take, and keeps what was typed", () => {
    const empty = play(NAME, { type: "type", value: "   " }, { type: "submit" });
    expect(empty.step).toBe("name");
    expect(empty.step === "name" && flat(empty.error ?? "")).toBe("Écrivez un prénom ou un pseudonyme.");
    expect(play(empty, { type: "type", value: "L" })).toEqual({ step: "name", value: "L", error: null });
    // The server refused it: back to the field with its reason.
    expect(checkIn({ step: "creating", name: "Lina" }, { type: "invalid", error: "Non." })).toEqual({ step: "name", value: "Lina", error: "Non." });
  });

  it("lends a guest badge when too many badges were just made from here, instead of keeping the visitor at the desk", () => {
    expect(checkIn({ step: "creating", name: "Lina" }, { type: "busy", error: "Trop." })).toEqual({ step: "guest" });
  });

  it("always offers a way back to the two choices while a name or an ID is asked (no Échap on a phone)", () => {
    for (const state of [NAME, CODE, { step: "name", value: "Li", error: "Non." }] as CheckIn[]) {
      expect(choicesOf(state).map((c) => [c.id, flat(c.label)])).toEqual([
        ["validate", "Valider"],
        ["back", "Retour"],
      ]);
      expect(checkIn(state, { type: "choose", id: "back" })).toEqual(ASK);
    }
  });

  it("asks nothing once the visitor has skipped the welcome, even if the welcome ends afterwards", () => {
    for (const from of [IDLE, ASK, NAME, { step: "lookup", code: "x" }, { step: "creating", name: "x" }] as CheckIn[]) {
      const skipped = checkIn(from, { type: "skip" });
      expect(skipped).toEqual({ step: "skipped" });
      expect(checkIn(skipped, { type: "greet", saved: null })).toBe(skipped);
      expect(checkIn(skipped, { type: "greet", saved: LINA.code })).toBe(skipped);
      expect(checkIn(skipped, { type: "created", visitor: LINA })).toBe(skipped);
      expect(choicesOf(skipped)).toEqual([]);
      expect(lineOf(skipped, from)).toBeNull();
    }
  });

  it("finds a badge from its typed ID", () => {
    expect(checkIn(ASK, { type: "choose", id: "badge" })).toEqual(CODE);
    const wrong = play(CODE, { type: "type", value: "V-7K4Q" }, { type: "submit" });
    expect(wrong.step === "code" && flat(wrong.error ?? "")).toBe("Un numéro de visiteur s’écrit comme V-7K4Q-2P9X.");
    expect(play(CODE, { type: "type", value: "v 7k4q 2p9x" }, { type: "submit" })).toEqual({ step: "finding", code: "V-7K4Q-2P9X" });
    expect(checkIn({ step: "finding", code: LINA.code }, { type: "found", visitor: LINA })).toEqual({ step: "badge", visitor: LINA, how: "typed" });
    expect(checkIn({ step: "finding", code: LINA.code }, { type: "busy", error: "Trop." })).toEqual({ step: "code", value: LINA.code, error: "Trop." });
  });

  it("offers to try again, or to start as a first visit, when no badge has that ID", () => {
    const missing = checkIn({ step: "finding", code: LINA.code }, { type: "not-found" });
    expect(missing).toEqual({ step: "not-found" });
    expect(checkIn(missing, { type: "choose", id: "retry" })).toEqual(CODE);
    expect(checkIn(missing, { type: "choose", id: "first" })).toEqual(NAME);
  });

  it("welcomes back the visitor this device remembers, or asks if the register has forgotten them", () => {
    const lookup: CheckIn = { step: "lookup", code: LINA.code };
    expect(checkIn(lookup, { type: "found", visitor: LINA })).toEqual({ step: "badge", visitor: LINA, how: "saved" });
    expect(checkIn(lookup, { type: "not-found" })).toEqual(ASK);
  });

  it("lends a guest badge whenever the register does not answer", () => {
    for (const from of [{ step: "lookup", code: LINA.code }, { step: "creating", name: "Lina" }, { step: "finding", code: LINA.code }] as CheckIn[]) {
      expect(checkIn(from, { type: "down" })).toEqual({ step: "guest" });
    }
  });

  it("goes back to the two choices from a field, and ignores what does not fit the step", () => {
    expect(checkIn({ step: "name", value: "Li", error: null }, { type: "back" })).toEqual(ASK);
    expect(checkIn({ step: "code", value: "V", error: "x" }, { type: "back" })).toEqual(ASK);
    const unexpected: [CheckIn, CheckInEvent][] = [
      [IDLE, { type: "submit" }],
      [ASK, { type: "found", visitor: LINA }],
      [ASK, { type: "choose", id: "retry" }],
      [NAME, { type: "choose", id: "badge" }],
      [{ step: "badge", visitor: LINA, how: "new" }, { type: "greet", saved: null }],
      [{ step: "guest" }, { type: "down" }],
    ];
    for (const [state, event] of unexpected) expect(checkIn(state, event)).toBe(state);
  });
});

describe("what the visitor can choose", () => {
  it("is the two answers, then « Valider » in a field, then a retry", () => {
    expect(choicesOf(ASK).map((c) => [c.id, flat(c.label)])).toEqual([
      ["first", "C’est ma première visite."],
      ["badge", "J’ai déjà un badge visiteur."],
    ]);
    expect(choicesOf(NAME).map((c) => c.id)).toEqual(["validate", "back"]);
    expect(choicesOf(CODE).map((c) => c.id)).toEqual(["validate", "back"]);
    expect(choicesOf({ step: "not-found" }).map((c) => [c.id, flat(c.label)])).toEqual([
      ["retry", "Réessayer"],
      ["first", "C’est ma première visite."],
    ]);
    for (const state of [IDLE, { step: "lookup", code: "x" }, { step: "creating", name: "x" }, { step: "guest" }] as CheckIn[]) {
      expect(choicesOf(state)).toEqual([]);
    }
  });

  it("« Valider » submits the field", () => {
    expect(play(NAME, { type: "type", value: "Lina" }, { type: "choose", id: "validate" })).toEqual({ step: "creating", name: "Lina" });
  });
});

describe("what the receptionist says on each step", () => {
  it("fits the step that starts", () => {
    expect(lineOf(ASK, IDLE)).toBe("first");
    expect(lineOf(NAME, ASK)).toBe("askName");
    expect(lineOf(CODE, ASK)).toBe("askCode");
    expect(lineOf({ step: "not-found" }, { step: "finding", code: "x" })).toBe("notFound");
    expect(lineOf({ step: "guest" }, { step: "lookup", code: "x" })).toBe("guest");
    expect(lineOf({ step: "badge", visitor: LINA, how: "new" }, { step: "creating", name: "Lina" })).toBe("created");
    expect(lineOf({ step: "badge", visitor: LINA, how: "saved" }, { step: "lookup", code: "x" })).toBe("welcomeBack");
    expect(lineOf({ step: "badge", visitor: LINA, how: "typed" }, { step: "finding", code: "x" })).toBe("found");
  });

  it("says nothing new while a field is being filled in", () => {
    expect(lineOf({ step: "name", value: "L", error: null }, NAME)).toBeNull();
    expect(lineOf({ step: "name", value: "", error: "x" }, NAME)).toBeNull();
    expect(lineOf({ step: "creating", name: "Lina" }, NAME)).toBeNull();
  });
});

describe("the visitor ID kept on this device", () => {
  it("is forgotten only when the register says it has no such badge", () => {
    const lookup: CheckIn = { step: "lookup", code: LINA.code };
    expect(forgetsSaved(lookup, checkIn(lookup, { type: "not-found" }))).toBe(true);
    expect(forgetsSaved(lookup, checkIn(lookup, { type: "down" }))).toBe(false);
    expect(forgetsSaved(lookup, checkIn(lookup, { type: "found", visitor: LINA }))).toBe(false);
    expect(forgetsSaved({ step: "finding", code: LINA.code }, { step: "not-found" })).toBe(false);
  });
});
