import { describe, expect, it } from "vitest";
import { EXHIBITS } from "@/content/museum";
import { CARD_META, rarityOf } from "../data/cards";
import { tableCards, tableRooms } from "../data/deck";
import { seeded } from "../rng";
import { addCopy, gainText, legendaryCount, ownedCount } from "./collection";
import { emptyDice, frequencies, largestGap, lesson, record, roll, theory, throwDice, total } from "./dice";
import { COHERENT_CHANCE, coherentCard, jackpotExplain, pullReels } from "./jackpot";
import { dealHand, isBluff, pokerExplain, pokerHint, rightCall, statement, type PokerVariant } from "./poker";
import { ACHIEVEMENTS, billetLine, emptyStats, newAchievements, titleOf } from "./progress";
import { PERIODS, periodCards, periodOdds, spinRoulette } from "./roulette";

const cards = tableCards();
const rooms = tableRooms().map((r) => r.slug);
const byId = new Map(cards.map((c) => [c.id, c]));
/** A plain space before : ; ! ? » or after «: it should be a non-breaking one. */
const noBreakingSpace = / [:;!?»]|« /;
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe("the cards of the casino", () => {
  it("has at least 35 cards, each with a type, a rarity and its own impact", () => {
    expect(cards.length).toBeGreaterThanOrEqual(35);
    for (const exhibit of EXHIBITS) expect(CARD_META[exhibit.id], exhibit.id).toBeDefined();
    expect(new Set(cards.map((c) => c.impact)).size).toBe(cards.length);
    for (const card of cards) {
      expect(card.nature === "invention").toBe(card.kind === "futur");
      expect(card.rarity).toBe(rarityOf(card));
    }
  });

  it("makes rarity follow the period: common before 2017, rare until 2026, epic for the imagined", () => {
    expect(rarityOf({ kind: "reel", year: 2006 })).toBe("commune");
    expect(rarityOf({ kind: "reel", year: 2016 })).toBe("commune");
    expect(rarityOf({ kind: "reel", year: 2017 })).toBe("rare");
    expect(rarityOf({ kind: "futur", year: 2038 })).toBe("epique");
    expect(new Set(cards.map((c) => c.rarity))).toEqual(new Set(["commune", "rare", "epique"]));
  });
});

describe("the collection", () => {
  const common = cards.find((c) => c.rarity === "commune")!;
  const epic = cards.find((c) => c.rarity === "epique")!;

  it("adds a new card, then gives points for duplicates, more for rarer ones", () => {
    const first = addCopy({}, common);
    expect(first.gain).toMatchObject({ isNew: true, points: 0 });
    const second = addCopy(first.collection, common);
    expect(second.gain).toMatchObject({ isNew: false, points: 1 });
    expect(second.collection[common.id].copies).toBe(2);
    const e = addCopy(addCopy({}, epic).collection, epic);
    expect(e.gain.points).toBe(3);
  });

  it("turns a card legendary at the jackpot, and pays 5 points for a legendary duplicate", () => {
    const owned = addCopy({}, common).collection;
    const upgraded = addCopy(owned, common, true);
    expect(upgraded.gain).toMatchObject({ isNew: false, legendary: true, points: 0 });
    expect(legendaryCount(upgraded.collection)).toBe(1);
    expect(addCopy(upgraded.collection, common, true).gain.points).toBe(5);
    expect(ownedCount(upgraded.collection)).toBe(1);
    for (const gain of [first(common), upgraded.gain]) expect(gainText(gain, "Titre")).not.toMatch(noBreakingSpace);
  });

  function first(card: typeof common) {
    return addCopy({}, card).gain;
  }
});

describe("the Poker des Souvenirs", () => {
  it("tells the truth about half the time, and every variant can come up", () => {
    const rng = seeded(21);
    const seen = new Map<PokerVariant, number>();
    let bluffs = 0;
    for (let i = 0; i < 2000; i += 1) {
      const hand = dealHand(cards, rng, `p${i}`, []);
      seen.set(hand.variant, (seen.get(hand.variant) ?? 0) + 1);
      if (isBluff(hand.variant)) bluffs += 1;
    }
    expect(seen.size).toBe(5);
    expect(bluffs / 2000).toBeGreaterThan(0.44);
    expect(bluffs / 2000).toBeLessThan(0.56);
  });

  it("states only the card's real year when it tells the truth, and a different one when it bluffs", () => {
    const rng = seeded(22);
    for (let i = 0; i < 500; i += 1) {
      const hand = dealHand(cards, rng, `p${i}`, []);
      const card = byId.get(hand.card)!;
      if (hand.variant === "vrai-reel" || hand.variant === "vrai-futur") expect(hand.claim).toBe(card.year);
      if (hand.variant === "bluff-annee") {
        expect(hand.claim).not.toBe(card.year);
        expect(hand.claim).toBeGreaterThanOrEqual(2006);
        expect(hand.claim).toBeLessThanOrEqual(2026);
      }
      if (hand.variant === "bluff-imagine") expect(hand.claim).toBeGreaterThanOrEqual(2027);
      if (hand.variant === "bluff-futur") expect(hand.claim).toBeLessThanOrEqual(2026);
      expect(card.kind === "reel").toBe(["vrai-reel", "bluff-annee", "bluff-imagine"].includes(hand.variant));
    }
  });

  it("uses the same words for truths and bluffs, and explains every answer", () => {
    const title = "Une fusée revient se poser";
    expect(statement({ variant: "vrai-reel", claim: 2015 }, title)).toBe(statement({ variant: "bluff-annee", claim: 2015 }, title));
    expect(statement({ variant: "bluff-futur", claim: 2015 }, title)).toBe(statement({ variant: "vrai-reel", claim: 2015 }, title));
    expect(statement({ variant: "vrai-futur", claim: 2038 }, title)).toBe(statement({ variant: "bluff-imagine", claim: 2038 }, title));
    for (const variant of ["vrai-reel", "bluff-annee", "bluff-imagine", "vrai-futur", "bluff-futur"] as const) {
      const explained = pokerExplain({ variant, claim: 2010 }, { year: 2015, seed: "Une graine." });
      expect(explained.verdict.startsWith(isBluff(variant) ? "Bluff" : "Nova disait vrai")).toBe(true);
      for (const text of [explained.verdict, ...explained.clues, statement({ variant, claim: 2010 }, title), pokerHint(variant === "vrai-futur")]) expect(text).not.toMatch(noBreakingSpace);
      expect(rightCall(variant)).toBe(isBluff(variant) ? "bluff" : "crois");
    }
  });

  it("does not deal a recent card again when another is left", () => {
    const recent = cards.slice(0, cards.length - 1).map((c) => c.id);
    expect(dealHand(cards, seeded(3), "p", recent).card).toBe(cards[cards.length - 1].id);
  });
});

describe("the Dés du Futur", () => {
  it("knows the theory: 1/6 per face, and 6/36 for a seven with two dice", () => {
    expect(sum(theory(1))).toBeCloseTo(1);
    expect(sum(theory(2))).toBeCloseTo(1);
    expect(theory(2)[5]).toBeCloseTo(6 / 36);
    expect(theory(2)[0]).toBeCloseTo(1 / 36);
  });

  it("tells the faces of the last throw, drawn exactly as before", () => {
    const thrown = throwDice(seeded(42), 2, 10);
    expect(thrown.results).toEqual(roll(seeded(42), 2, 10));
    expect(thrown.faces).toHaveLength(2);
    expect(thrown.faces[0] + thrown.faces[1]).toBe(thrown.results[9]);
    expect(throwDice(seeded(7), 1, 1).faces).toEqual(throwDice(seeded(7), 1, 1).results);
  });

  it("rolls fair dice: the frequencies come close to the probabilities over many rolls", () => {
    const rng = seeded(31);
    let stats = emptyDice();
    const few = roll(rng, 2, 10);
    expect(few.every((v) => v >= 2 && v <= 12)).toBe(true);
    stats = record(stats, 2, few);
    const gapFew = largestGap(stats, 2);
    stats = record(stats, 2, roll(rng, 2, 20000));
    expect(total(stats.two)).toBe(20010);
    expect(largestGap(stats, 2)).toBeLessThan(0.01);
    expect(largestGap(stats, 2)).toBeLessThan(gapFew);
    expect(sum(frequencies(stats, 2))).toBeCloseTo(1);
    const one = record(emptyDice(), 1, roll(rng, 1, 600));
    expect(one.one.every((c) => c > 60 && c < 140)).toBe(true);
  });

  it("explains in simple words, for few and for many rolls", () => {
    const rng = seeded(32);
    const texts = [lesson(emptyDice(), 1), lesson(record(emptyDice(), 1, roll(rng, 1, 10)), 1), lesson(record(emptyDice(), 2, roll(rng, 2, 1000)), 2)];
    expect(texts[2]).toContain("loi des grands nombres");
    for (const text of texts) expect(text).not.toMatch(noBreakingSpace);
  });
});

describe("the Roulette Souvenir", () => {
  it("keeps the imagined futures apart from the real periods", () => {
    for (const period of PERIODS) {
      const pool = periodCards(cards, period.id);
      expect(pool.length).toBeGreaterThan(0);
      expect(pool.every((c) => (c.kind === "futur") === period.fictional)).toBe(true);
      expect(pool.every((c) => c.year >= period.from && c.year <= period.to)).toBe(true);
    }
    const all = PERIODS.flatMap((p) => periodCards(cards, p.id).map((c) => c.id));
    expect(new Set(all).size).toBe(cards.length);
  });

  it("shows exact odds before the spin, and lands only in the period chosen", () => {
    const pool = periodCards(cards, "2017-2026");
    const odds = periodOdds(cards, "2017-2026", [pool[0].id], rooms);
    expect(odds.count).toBe(pool.length);
    expect(odds.perCard).toBeCloseTo(1 / pool.length);
    expect(odds.fresh).toBeCloseTo((pool.length - 1) / pool.length);
    expect(sum(Object.values(odds.byRoom))).toBeCloseTo(1);
    const rng = seeded(41);
    for (let i = 0; i < 200; i += 1) expect(pool).toContain(spinRoulette(cards, "2017-2026", rng));
  });
});

describe("the Jackpot Souvenir", () => {
  it("finds the card three reels describe, and only that one", () => {
    const card = cards[4];
    expect(coherentCard(cards, { room: card.room, year: card.year, impact: card.impact })).toBe(card);
    expect(coherentCard(cards, { room: card.room === "espace" ? "sante" : "espace", year: card.year, impact: card.impact })).toBeNull();
  });

  it("is coherent about one time in five, and never by mistake otherwise", () => {
    const rng = seeded(51);
    let coherent = 0;
    for (let i = 0; i < 3000; i += 1) {
      const pulled = pullReels(cards, rng);
      expect(coherentCard(cards, pulled.reels)?.id ?? null).toBe(pulled.card?.id ?? null);
      if (pulled.card) coherent += 1;
      expect(jackpotExplain(pulled, (slug) => slug)).not.toMatch(noBreakingSpace);
    }
    expect(Math.abs(coherent / 3000 - COHERENT_CHANCE)).toBeLessThan(0.03);
  });
});

describe("progress: achievements, titles, the ticket's line", () => {
  it("unlocks each achievement once, from what was really played", () => {
    expect(newAchievements([], { stats: emptyStats(), legendary: 0 })).toEqual([]);
    const stats = { ...emptyStats(), spins: 1, bestStreak: 5, bluffsCaught: 5, diceRolled: 100 };
    expect(newAchievements([], { stats, legendary: 1 })).toEqual(ACHIEVEMENTS.map((a) => a.id));
    expect(newAchievements(["premier-tour"], { stats: { ...emptyStats(), spins: 3 }, legendary: 0 })).toEqual([]);
  });

  it("gives a title that grows with the collection", () => {
    expect(titleOf(0).title).toBe("Visiteur du casino");
    expect(titleOf(3)).toMatchObject({ title: "Apprenti croupier", next: { at: 8 } });
    expect(titleOf(35)).toMatchObject({ title: "Légende de 2046", next: null });
    expect(billetLine(1, 35)).toBe("Votre billet : 1 carte gagnée sur 35");
    expect(billetLine(4, 35)).toBe("Votre billet : 4 cartes gagnées sur 35");
  });
});
