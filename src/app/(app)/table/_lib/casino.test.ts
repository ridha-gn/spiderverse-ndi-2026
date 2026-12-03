import { describe, expect, it } from "vitest";
import { chooseCard, learn, type Card, type Memory } from "./ai/croupier";
import { novaLine, weakestArm, type NovaInput } from "./ai/nova";
import { normalise, percentOf, roomOdds } from "./ai/odds";
import { tableCards, tableRooms } from "./data/deck";
import { emptyStats } from "./games/progress";
import { ROUND_SIZE, clearCard, deal, outcomeText, placeBet } from "./games/table";
import { seeded } from "./rng";
import { initialTable, type Table } from "./store/state";

// The pieces added for the casino room of the 3D visit: the odds shown before the wheel turns, the table
// cleared without dealing (the wheel deals), and what Nova says.

const cards = tableCards();
const deck: Card[] = cards.map(({ id, room, kind }) => ({ id, room, kind }));
const rooms = tableRooms().map((room) => room.slug);
const sum = (odds: Readonly<Record<string, number>>) => Object.values(odds).reduce((a, b) => a + b, 0);

function teach(memory: Memory, arm: string, right: number, wrong: number): Memory {
  let m = memory;
  for (let i = 0; i < right; i += 1) m = learn(m, arm, true);
  for (let i = 0; i < wrong; i += 1) m = learn(m, arm, false);
  return m;
}

describe("the deck for the table and the casino room", () => {
  it("is every exhibit of the five rooms, each with its source", () => {
    expect(rooms).toHaveLength(5);
    expect(cards.length).toBeGreaterThanOrEqual(35);
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    for (const card of cards) {
      expect(rooms).toContain(card.room);
      expect(card.source.url).toMatch(/^https:\/\//);
      expect(card.kind === "reel" ? card.year <= 2026 : card.year >= 2027).toBe(true);
    }
  });
});

describe("the odds shown before the wheel turns", () => {
  it("normalises weights into shares that add up to one, ignoring negatives, and keeps all-zero at zero", () => {
    const shares = normalise({ espace: 2, sante: 1, planete: 1, numerique: -3, societe: 0 });
    expect(shares).toEqual({ espace: 0.5, sante: 0.25, planete: 0.25, numerique: 0, societe: 0 });
    expect(sum(shares)).toBeCloseTo(1, 12);
    expect(normalise({ a: 0, b: 0 })).toEqual({ a: 0, b: 0 });
    expect(normalise({})).toEqual({});
  });

  it("add up to one, in both modes, and are exact by chance", () => {
    expect(sum(normalise({ a: 2, b: 6 }))).toBeCloseTo(1);
    expect(normalise({ a: 0, b: 0 })).toEqual({ a: 0, b: 0 });
    const ia = roomOdds(deck, {}, { mode: "ia", exclude: [], rooms, samples: 2000 });
    const hasard = roomOdds(deck, {}, { mode: "hasard", exclude: [], rooms });
    expect(sum(ia)).toBeCloseTo(1);
    expect(sum(hasard)).toBeCloseTo(1);
    for (const room of rooms) expect(hasard[room]).toBeCloseTo(deck.filter((card) => card.room === room).length / deck.length);
  });

  it("are the same for the same memory, and give nothing to a room with no card left", () => {
    const memory = teach({}, "espace:futur", 1, 3);
    const options = { mode: "ia" as const, exclude: [], rooms, samples: 1500 };
    expect(roomOdds(deck, memory, options)).toEqual(roomOdds(deck, memory, options));
    const spent = deck.filter((card) => card.room === "sante").map((card) => card.id);
    expect(roomOdds(deck, memory, { ...options, exclude: spent }).sante).toBe(0);
    expect(roomOdds(deck, memory, { ...options, mode: "hasard", exclude: spent }).sante).toBe(0);
    expect(sum(roomOdds(deck, memory, { ...options, exclude: deck.map((card) => card.id) }))).toBe(0);
  });

  it("favour the room the visitor gets wrong, as Nova's own draws do", () => {
    let memory: Memory = {};
    for (const room of rooms) memory = teach(memory, `${room}:reel`, 6, 0);
    for (const room of rooms) memory = teach(memory, `${room}:futur`, 6, 0);
    memory = teach(memory, "planete:futur", 0, 6);
    const odds = roomOdds(deck, memory, { mode: "ia", exclude: [], rooms, samples: 3000 });
    for (const room of rooms) if (room !== "planete") expect(odds.planete).toBeGreaterThan(odds[room] * 3);
    // The estimate agrees with what the croupier actually deals.
    const rng = seeded(7);
    let planete = 0;
    for (let i = 0; i < 3000; i += 1) if (chooseCard(deck, memory, { rng, mode: "ia", exclude: [], collected: [] })?.card.room === "planete") planete += 1;
    expect(Math.abs(planete / 3000 - odds.planete)).toBeLessThan(0.04);
  });

  it("are written the French way, never showing 0 % for a room that can still come up", () => {
    expect(percentOf(0.234)).toBe("23 %");
    expect(percentOf(0.002)).toBe("< 1 %");
    expect(percentOf(0)).toBe("0 %");
  });
});

describe("the wheel deals, the table waits", () => {
  it("clears a turned card without dealing, then ends the round after ten", () => {
    const rng = seeded(3);
    let n = 0;
    let table: Table = deal(initialTable(), deck, rng, `g${(n += 1)}`);
    const card = table.round.current!.card;
    table = placeBet(table, card.kind, 1);
    expect(table.round.phase).toBe("revele");
    table = clearCard(table);
    expect(table.round.current).toBeNull();
    expect(table.round.phase).toBe("mise");
    expect(clearCard(table)).toBe(table);
    for (let i = 1; i < ROUND_SIZE; i += 1) table = clearCard(placeBet(deal(table, deck, rng, `g${(n += 1)}`), "reel", 1));
    expect(table.round.phase).toBe("fin");
    const next = clearCard(table);
    expect(next.round).toMatchObject({ number: 2, phase: "mise", current: null, plays: [] });
    expect(next.chips).toBe(table.chips);
  });

  it("says what happened, with the bonus, the house's credit and the collection", () => {
    const won = { card: "x", isNew: true, legendary: false, points: 0 };
    expect(outcomeText({ right: true, bet: 2, gain: 2, bonus: false, credit: false, won }, "futur")).toBe(
      "Gagné : c’était un souvenir du futur. Plus 2 jetons. La carte rejoint votre collection.",
    );
    const text = outcomeText({ right: false, bet: 1, gain: -1, bonus: false, credit: true, won: null }, "reel");
    expect(text).toContain("Moins 1 jeton.");
    expect(text).toContain("trois jetons");
    expect(outcomeText({ right: true, bet: 1, gain: 1, bonus: false, credit: false, won: { ...won, isNew: false, points: 2 } }, "reel")).toContain(
      "Doublon : 2 points de collection.",
    );
  });
});

describe("what Nova says", () => {
  const name = (slug: string) => tableRooms().find((room) => room.slug === slug)?.name ?? slug;
  const input = (table: Table, owned = 0): NovaInput => ({ ...table, owned });

  it("welcomes a new visitor, then follows the game", () => {
    expect(novaLine(input(initialTable()), name).mood).toBe("accueil");
    const played: Table = { ...initialTable(), history: [{ id: deck[0].id, arm: "espace:reel", bet: 1, guess: "reel", right: true, mode: "ia" }] };
    expect(novaLine(input(played), name).mood).toBe("confiance");
    expect(novaLine(input({ ...played, mode: "hasard" }), name).mood).toBe("hasard");
    expect(novaLine(input({ ...played, round: { ...played.round, streak: 3 } }), name).text).toContain("Encore 2");
  });

  it("names the kind of card the visitor gets wrong, with a hint that gives no answer away", () => {
    const memory = teach(teach({}, "sante:futur", 0, 3), "espace:reel", 3, 0);
    const table: Table = { ...initialTable(), memory, history: [{ id: deck[0].id, arm: "sante:futur", bet: 1, guess: "reel", right: false, mode: "ia" }] };
    expect(weakestArm(table.memory)).toMatchObject({ room: "sante", kind: "futur" });
    const line = novaLine(input(table), name);
    expect(line.mood).toBe("conseil");
    expect(line.text).toContain("Les souvenirs du futur de la Salle Santé");
    expect(line.text).not.toMatch(/ [:;!?]/);
  });

  it("recommends a challenge not tried yet, and only what the visitor can afford", () => {
    const history = Array.from({ length: 4 }, () => ({ id: deck[0].id, arm: "espace:reel", bet: 1, guess: "reel" as const, right: true, mode: "ia" as const }));
    const table: Table = { ...initialTable(), history };
    expect(novaLine(input(table), name)).toMatchObject({ mood: "defi", game: "poker" });
    const pokerDone = { ...emptyStats(), pokerPlayed: 2 };
    expect(novaLine(input({ ...table, stats: pokerDone }), name).game).toBe("des");
    const diceDone = { ...pokerDone, diceRolled: 20 };
    expect(novaLine(input({ ...table, stats: diceDone, chips: 2 }), name).mood).toBe("confiance");
    expect(novaLine(input({ ...table, stats: diceDone, chips: 5 }), name).game).toBe("roulette");
    expect(novaLine(input({ ...table, stats: { ...diceDone, roulette: 1 }, chips: 5 }, 4), name).game).toBe("jackpot");
  });
});
