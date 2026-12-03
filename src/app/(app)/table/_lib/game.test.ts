import { describe, expect, it } from "vitest";
import { EXHIBITS } from "@/content/museum";
import { armOf, betaSample, chooseCard, errorEstimate, explain, learn, type Card, type Memory } from "./croupier";
import {
  CREDIT,
  EGG_BONUS,
  JACKPOT,
  MAX_BET,
  ROUND_SIZE,
  START_CHIPS,
  byMode,
  calibration,
  closeGuide,
  deal,
  findEgg,
  initialTable,
  newRound,
  next,
  parseTable,
  placeBet,
  setMode,
  type Table,
} from "./game";
import { seeded } from "./rng";

const DECK: Card[] = EXHIBITS.map((e) => ({ id: e.id, room: e.room, kind: e.kind }));
const other = (kind: Card["kind"]) => (kind === "reel" ? "futur" : "reel");

/** Plays one card: right or wrong on purpose. */
function play(table: Table, right: boolean, bet = 1): Table {
  const card = table.round.current!.card;
  return placeBet(table, right ? card.kind : other(card.kind), bet);
}

describe("the deck", () => {
  it("is the museum itself: every exhibit, real and imagined", () => {
    expect(DECK.length).toBe(EXHIBITS.length);
    expect(DECK.some((c) => c.kind === "reel") && DECK.some((c) => c.kind === "futur")).toBe(true);
  });
});

describe("the rules of the table", () => {
  it("deals one card face down, then waits for a bet", () => {
    const table = deal(initialTable(), DECK, seeded(1));
    expect(table.round.phase).toBe("mise");
    expect(table.round.current).not.toBeNull();
    expect(deal(table, DECK, seeded(2))).toBe(table);
    // A card turned over stays on the table (after a reload, for instance) until the visitor moves on.
    const revealed = play(table, true);
    expect(deal(revealed, DECK, seeded(3))).toBe(revealed);
  });

  it("pays even money, collects the card when the bet is right", () => {
    const start = deal(initialTable(), DECK, seeded(3));
    const won = play(start, true, 3);
    expect(won.chips).toBe(START_CHIPS + 3);
    expect(won.collection).toEqual([start.round.current!.card.id]);
    expect(won.round.last).toMatchObject({ right: true, gain: 3, collected: true });
    const lost = play(start, false, 2);
    expect(lost.chips).toBe(START_CHIPS - 2);
    expect(lost.collection).toEqual([]);
  });

  it("refuses a bet out of range, or with no card waiting", () => {
    const table = deal(initialTable(), DECK, seeded(4));
    expect(placeBet(table, "reel", 0)).toBe(table);
    expect(placeBet(table, "reel", MAX_BET + 1)).toBe(table);
    expect(placeBet(table, "reel", 1.5)).toBe(table);
    const after = play(table, true);
    expect(placeBet(after, "reel", 1)).toBe(after);
  });

  it("never leaves the visitor with nothing: the house gives chips back", () => {
    let table: Table = { ...initialTable(), chips: 2 };
    table = deal(table, DECK, seeded(5));
    table = play(table, false, 2);
    expect(table.chips).toBe(CREDIT);
    expect(table.round.last?.credit).toBe(true);
  });

  it("pays the jackpot on every fifth right answer in a row", () => {
    let table = deal(initialTable(), DECK, seeded(6));
    for (let i = 0; i < 5; i += 1) {
      table = play(table, true, 1);
      if (i < 4) table = next(table, DECK, seeded(10 + i));
    }
    expect(table.round.last?.jackpot).toBe(true);
    expect(table.chips).toBe(START_CHIPS + 5 + JACKPOT);
  });

  it("ends a round after ten cards, never dealing the same card twice, and keeps everything for the next", () => {
    const rng = seeded(7);
    let table = deal(initialTable(), DECK, rng);
    for (let i = 0; i < ROUND_SIZE; i += 1) table = next(play(table, i % 2 === 0), DECK, rng);
    expect(table.round.phase).toBe("fin");
    expect(new Set(table.round.dealt).size).toBe(ROUND_SIZE);
    const again = newRound(table, DECK, rng);
    expect(again.round.number).toBe(2);
    expect(again.round.phase).toBe("mise");
    expect(again.collection).toEqual(table.collection);
    expect(again.memory).toEqual(table.memory);
  });

  it("opens « Comment jouer » until the visitor closes it", () => {
    expect(initialTable().guideSeen).toBe(false);
    const closed = closeGuide(initialTable());
    expect(closed.guideSeen).toBe(true);
    expect(closeGuide(closed)).toBe(closed);
    expect(parseTable(JSON.parse(JSON.stringify(closed)), DECK).guideSeen).toBe(true);
  });

  it("pays the hidden 777 only once", () => {
    const once = findEgg(initialTable());
    expect(once.chips).toBe(START_CHIPS + EGG_BONUS);
    expect(findEgg(once).chips).toBe(once.chips);
  });

  it("measures the visitor's flair per bet, and compares the AI with chance", () => {
    const plays = [
      { id: "a", arm: "x:reel", bet: 3, guess: "reel" as const, right: true, mode: "ia" as const },
      { id: "b", arm: "x:reel", bet: 3, guess: "reel" as const, right: false, mode: "hasard" as const },
      { id: "c", arm: "x:reel", bet: 1, guess: "reel" as const, right: true, mode: "ia" as const },
    ];
    expect(calibration(plays)).toEqual([
      { bet: 1, count: 1, right: 1 },
      { bet: 2, count: 0, right: 0 },
      { bet: 3, count: 2, right: 1 },
    ]);
    expect(byMode(plays)).toEqual({ ia: { count: 2, right: 2 }, hasard: { count: 1, right: 0 } });
  });
});

describe("what the browser kept", () => {
  it("survives anything stored, and starts fresh from garbage", () => {
    for (const raw of [null, 3, "x", [], { v: 2 }, { v: 1, chips: -4, collection: "no", round: { number: "x" } }]) {
      const table = parseTable(raw, DECK);
      expect(table.chips).toBeGreaterThanOrEqual(1);
      expect(table.round.phase).toBe("mise");
    }
  });

  it("gives back a game in progress exactly, and drops unknown cards", () => {
    let table = deal(initialTable(), DECK, seeded(8));
    table = play(table, true, 2);
    const back = parseTable(JSON.parse(JSON.stringify({ ...table, collection: [...table.collection, "nulle-part"] })), DECK);
    expect(back).toEqual(table);
  });
});

describe("the AI croupier", () => {
  it("draws error rates that follow what it has seen", () => {
    const rng = seeded(9);
    const draws = Array.from({ length: 2000 }, () => betaSample(rng, 9, 3));
    const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
    expect(mean).toBeGreaterThan(0.7);
    expect(mean).toBeLessThan(0.8);
    expect(draws.every((x) => x > 0 && x < 1)).toBe(true);
  });

  it("learns: the estimate rises with mistakes and falls with right answers", () => {
    let memory: Memory = {};
    expect(errorEstimate(memory, "sante:futur")).toBe(0.5);
    memory = learn(learn(memory, "sante:futur", false), "sante:futur", false);
    expect(errorEstimate(memory, "sante:futur")).toBeCloseTo(0.75);
    memory = learn(memory, "espace:reel", true);
    expect(errorEstimate(memory, "espace:reel")).toBeCloseTo(1 / 3);
  });

  it("deals more of what the visitor gets wrong than chance would", () => {
    // The visitor always gets imagined souvenirs of the Santé room wrong, everything else right.
    let memory: Memory = {};
    for (const card of DECK) memory = learn(memory, armOf(card), !(card.room === "sante" && card.kind === "futur"));
    for (let i = 0; i < 6; i += 1) memory = learn(memory, "sante:futur", false);
    const count = (mode: "ia" | "hasard") => {
      const rng = seeded(11);
      let hits = 0;
      for (let i = 0; i < 400; i += 1) {
        const choice = chooseCard(DECK, memory, { rng, mode, exclude: [], collected: [] })!;
        if (choice.arm === "sante:futur") hits += 1;
      }
      return hits;
    };
    expect(count("ia")).toBeGreaterThan(count("hasard") * 3);
  });

  it("prefers a card not yet collected, and never deals an excluded one", () => {
    const santeFutur = DECK.filter((c) => c.room === "sante" && c.kind === "futur");
    const memory: Memory = { "sante:futur": { right: 0, wrong: 50 } };
    const rng = seeded(12);
    for (let i = 0; i < 50; i += 1) {
      const choice = chooseCard(DECK, memory, { rng, mode: "ia", exclude: [santeFutur[0].id], collected: [] })!;
      expect(choice.card.id).not.toBe(santeFutur[0].id);
    }
    const fresh = chooseCard(santeFutur, memory, { rng, mode: "ia", exclude: [], collected: [santeFutur[0].id] })!;
    expect(fresh.card.id).toBe(santeFutur[1].id);
    expect(chooseCard(DECK, memory, { rng, mode: "ia", exclude: DECK.map((c) => c.id), collected: [] })).toBeNull();
  });

  it("explains itself in French, without a breaking space missing", () => {
    const rng = seeded(13);
    const table = deal(setMode(initialTable(), "ia"), DECK, rng);
    const texts = [explain(table.round.current!, "Salle Santé")];
    texts.push(explain({ ...table.round.current!, seen: 9, estimate: 0.6 }, "Salle Santé"));
    texts.push(explain({ ...table.round.current!, seen: 9, estimate: 0.1 }, "Salle Santé"));
    texts.push(explain({ ...table.round.current!, mode: "hasard" }, "Salle Santé"));
    for (const text of texts) {
      expect(text).toContain("Salle Santé");
      expect(text).not.toMatch(/ [:;!?%]/);
    }
  });
});
