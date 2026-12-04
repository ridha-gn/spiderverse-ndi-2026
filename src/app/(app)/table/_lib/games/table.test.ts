import { describe, expect, it } from "vitest";
import { EXHIBITS } from "@/content/museum";
import { armOf, betaSample, chooseCard, errorEstimate, explain, learn, type Card, type Memory } from "../ai/croupier";
import { seeded } from "../rng";
import { initialTable, type Table } from "../store/state";
import { CREDIT, MAX_BET, ROUND_SIZE, START_CHIPS, STREAK_BONUS, afterLoss, byMode, calibration, clearCard, deal, placeBet } from "./table";

const DECK: Card[] = EXHIBITS.map((e) => ({ id: e.id, room: e.room, kind: e.kind }));
const other = (kind: Card["kind"]) => (kind === "reel" ? "futur" : "reel");
let ids = 0;
const id = () => `g${(ids += 1)}`;

/** Plays one card: right or wrong on purpose. */
function play(table: Table, right: boolean, bet = 1): Table {
  const card = table.round.current!.card;
  return placeBet(table, right ? card.kind : other(card.kind), bet);
}

describe("the deck", () => {
  it("is the museum itself: every exhibit, real and imagined", () => {
    expect(DECK.length).toBe(EXHIBITS.length);
    expect(DECK.length).toBeGreaterThanOrEqual(35);
    expect(DECK.some((c) => c.kind === "reel") && DECK.some((c) => c.kind === "futur")).toBe(true);
  });
});

describe("the rules of the table", () => {
  it("deals one card face down with a game id, then waits for a bet", () => {
    const table = deal(initialTable(), DECK, seeded(1), "partie-1");
    expect(table.round.phase).toBe("mise");
    expect(table.round.current).not.toBeNull();
    expect(table.round.game).toBe("partie-1");
    expect(deal(table, DECK, seeded(2), "partie-2")).toBe(table);
    // A card turned over stays on the table (after a reload, for instance) until the visitor moves on.
    const revealed = play(table, true);
    expect(revealed.round.game).toBeNull();
    expect(deal(revealed, DECK, seeded(3), id())).toBe(revealed);
  });

  it("pays even money", () => {
    const start = deal(initialTable(), DECK, seeded(3), id());
    const won = play(start, true, 3);
    expect(won.chips).toBe(START_CHIPS + 3);
    expect(won.round.last).toMatchObject({ right: true, gain: 3, bonus: false });
    const lost = play(start, false, 2);
    expect(lost.chips).toBe(START_CHIPS - 2);
  });

  it("refuses a bet out of range, or with no card waiting", () => {
    const table = deal(initialTable(), DECK, seeded(4), id());
    expect(placeBet(table, "reel", 0)).toBe(table);
    expect(placeBet(table, "reel", MAX_BET + 1)).toBe(table);
    expect(placeBet(table, "reel", 1.5)).toBe(table);
    const after = play(table, true);
    expect(placeBet(after, "reel", 1)).toBe(after);
  });

  it("never leaves the visitor with nothing: the house gives chips back", () => {
    let table: Table = { ...initialTable(), chips: 2 };
    table = deal(table, DECK, seeded(5), id());
    table = play(table, false, 2);
    expect(table.chips).toBe(CREDIT);
    expect(table.round.last?.credit).toBe(true);
    expect(afterLoss(0)).toEqual({ chips: CREDIT, credit: true });
    expect(afterLoss(1)).toEqual({ chips: 1, credit: false });
  });

  it("pays the Série de 5 bonus on every fifth right answer in a row, and remembers the best streak", () => {
    let table = deal(initialTable(), DECK, seeded(6), id());
    for (let i = 0; i < 5; i += 1) {
      table = play(table, true, 1);
      if (i < 4) table = deal(clearCard(table), DECK, seeded(10 + i), id());
    }
    expect(table.round.last?.bonus).toBe(true);
    expect(table.chips).toBe(START_CHIPS + 5 + STREAK_BONUS);
    expect(table.stats.bestStreak).toBe(5);
  });

  it("ends a round after ten cards, never dealing the same card twice, and keeps everything for the next", () => {
    const rng = seeded(7);
    let table = initialTable();
    for (let i = 0; i < ROUND_SIZE; i += 1) table = clearCard(play(deal(table, DECK, rng, id()), i % 2 === 0));
    expect(table.round.phase).toBe("fin");
    expect(new Set(table.round.dealt).size).toBe(ROUND_SIZE);
    const again = clearCard(table);
    expect(again.round.number).toBe(2);
    expect(again.round.phase).toBe("mise");
    expect(again.memory).toEqual(table.memory);
    expect(again.chips).toBe(table.chips);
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

describe("the AI croupier (a multi-armed bandit, Thompson sampling)", () => {
  it("draws error rates that follow what it has seen", () => {
    const rng = seeded(9);
    const draws = Array.from({ length: 2000 }, () => betaSample(rng, 9, 3));
    const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
    expect(mean).toBeGreaterThan(0.7);
    expect(mean).toBeLessThan(0.8);
    expect(draws.every((x) => x > 0 && x < 1)).toBe(true);
  });

  it("has ten arms: each room × real or imagined", () => {
    expect(new Set(DECK.map(armOf)).size).toBe(10);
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
    const table = deal(initialTable(), DECK, rng, id());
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

describe("the deal follows the level and avoids repeats", () => {
  type Ranked = Card & { rarity: "commune" | "rare" };
  // One arm only (espace:reel), so the choice inside the arm is all that is tested.
  const arm: Ranked[] = [
    { id: "c1", room: "espace", kind: "reel", rarity: "commune" },
    { id: "r1", room: "espace", kind: "reel", rarity: "rare" },
  ];
  const commune = (card: Card) => (card as Ranked).rarity === "commune";
  const rare = (card: Card) => (card as Ranked).rarity === "rare";

  it("still deals a card not yet collected first, whatever the level prefers", () => {
    const rng = seeded(21);
    for (let i = 0; i < 50; i += 1) {
      expect(chooseCard(arm, {}, { rng, mode: "ia", exclude: [], collected: ["c1"], prefer: commune })!.card.id).toBe("r1");
    }
  });

  it("deals the level's cards when both are new: common ones first, rare ones later", () => {
    const rng = seeded(22);
    for (let i = 0; i < 50; i += 1) {
      expect(chooseCard(arm, {}, { rng, mode: "ia", exclude: [], collected: [], prefer: commune })!.card.id).toBe("c1");
      expect(chooseCard(arm, {}, { rng, mode: "ia", exclude: [], collected: [], prefer: rare })!.card.id).toBe("r1");
    }
  });

  it("avoids a card dealt recently when its kind has another", () => {
    const rng = seeded(23);
    for (let i = 0; i < 50; i += 1) {
      expect(chooseCard(arm, {}, { rng, mode: "ia", exclude: [], collected: [], recent: ["c1"], prefer: commune })!.card.id).toBe("r1");
    }
  });

  it("still deals when every card of the kind was dealt recently", () => {
    const choice = chooseCard(arm, {}, { rng: seeded(24), mode: "ia", exclude: [], collected: [], recent: ["c1", "r1"] });
    expect(choice).not.toBeNull();
  });

  it("ignores the level and the repeats in « hasard » mode", () => {
    const rng = seeded(25);
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) seen.add(chooseCard(arm, {}, { rng, mode: "hasard", exclude: [], collected: [], recent: ["c1"], prefer: rare })!.card.id);
    expect(seen).toEqual(new Set(["c1", "r1"]));
  });

  it("deals by the visitor's level at the table: common cards for a beginner", () => {
    const deck: Ranked[] = [...arm];
    const table = deal(initialTable(), deck, seeded(26), id());
    expect(table.round.current!.card.id).toBe("c1");
    const expert = { ...initialTable(), memory: Object.fromEntries(["a", "b", "c", "d", "e", "f"].map((r) => [`${r}:reel`, { right: 3, wrong: 0 }])) };
    expect(deal(expert, deck, seeded(26), id()).round.current!.card.id).toBe("r1");
  });
});
