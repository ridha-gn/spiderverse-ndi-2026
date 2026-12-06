import { describe, expect, it } from "vitest";
import { tableCards } from "../data/deck";
import { JACKPOT_COST } from "../games/jackpot";
import { ROULETTE_COST } from "../games/roulette";
import { CREDIT, EGG_BONUS, START_CHIPS } from "../games/table";
import { seeded } from "../rng";
import { act, parseAction, type Action, type Context } from "./actions";
import { fromLegacy, initialTable, parseTable, type Table } from "./state";
import { viewOf } from "./view";

const deck = tableCards();
let n = 0;
const ctx = (seed = 1, fresh = false): Context => ({ deck, rng: seeded(seed), newId: () => `jeu-${(n += 1)}`, fresh });
const run = (table: Table, ...actions: Action[]) => actions.reduce((t, a, i) => act(t, a, ctx(100 + i)).table, table);
const kindOf = (table: Table) => table.round.current!.card.kind;

describe("the casino's actions, on the server", () => {
  it("reads only well-formed actions", () => {
    expect(parseAction({ type: "deal" })).toEqual({ type: "deal" });
    expect(parseAction({ type: "bet", game: "x", guess: "reel", bet: 2 })).toEqual({ type: "bet", game: "x", guess: "reel", bet: 2 });
    for (const raw of [null, "deal", { type: "chips", value: 999 }, { type: "bet", game: "x", guess: "peut-être", bet: 1 }, { type: "dice", dice: 3, rolls: 10 }, { type: "dice", dice: 1, rolls: 5000 }, { type: "roulette", period: "1990" }]) {
      expect(parseAction(raw)).toBeNull();
    }
  });

  it("deals with the wheel, counts the first spin, and unlocks « Premier tour »", () => {
    const result = act(initialTable(), { type: "deal" }, ctx());
    expect(result.table.round.current).not.toBeNull();
    expect(result.table.stats.spins).toBe(1);
    expect(result.unlocked).toEqual(["premier-tour"]);
  });

  it("pays a right bet and collects the card; a duplicate gives points", () => {
    let table = run(initialTable(), { type: "deal" });
    const card = table.round.current!.card;
    table = act(table, { type: "bet", game: table.round.game!, guess: kindOf(table), bet: 3 }, ctx()).table;
    expect(table.chips).toBe(START_CHIPS + 3);
    expect(table.collection[card.id]).toEqual({ copies: 1, legendary: false });
    expect(table.round.last?.won).toMatchObject({ isNew: true });
  });

  it("refuses to pay the same game twice (double claim)", () => {
    const dealt = run(initialTable(), { type: "deal" });
    const bet: Action = { type: "bet", game: dealt.round.game!, guess: kindOf(dealt), bet: 2 };
    const paid = act(dealt, bet, ctx());
    expect(paid.error).toBeUndefined();
    const again = act(paid.table, bet, ctx());
    expect(again.error?.status).toBe(409);
    expect(again.table).toBe(paid.table);
    // A bet naming another game, or an invented one, is refused too.
    const next = run(paid.table, { type: "clear" }, { type: "deal" });
    expect(act(next, { ...bet, game: "invente" }, ctx()).error?.status).toBe(400);
    expect(act(next, bet, ctx()).error?.status).toBe(409);
  });

  it("never lets the browser choose its winnings: bets are capped by the chips", () => {
    const poor = run({ ...initialTable(), chips: 2 }, { type: "deal" });
    expect(act(poor, { type: "bet", game: poor.round.game!, guess: "reel", bet: 3 }, ctx()).error?.status).toBe(400);
  });

  it("credits the house's three chips when the balance falls below one", () => {
    const dealt = run({ ...initialTable(), chips: 1 }, { type: "deal" });
    const lost = act(dealt, { type: "bet", game: dealt.round.game!, guess: kindOf(dealt) === "reel" ? "futur" : "reel", bet: 1 }, ctx()).table;
    expect(lost.chips).toBe(CREDIT);
    expect(lost.round.last?.credit).toBe(true);
  });

  it("plays a poker hand once: the answer pays, a second answer is refused", () => {
    const dealt = run(initialTable(), { type: "poker-deal" });
    const hand = dealt.poker!;
    // Asking again does not change the statement for an easier one.
    expect(act(dealt, { type: "poker-deal" }, ctx(7)).table.poker).toEqual(hand);
    const call = hand.variant.startsWith("bluff") ? "bluff" : "crois";
    const answered = act(dealt, { type: "poker-answer", game: hand.id, call, bet: 2 }, ctx()).table;
    expect(answered.chips).toBe(START_CHIPS + 2);
    expect(answered.poker?.phase).toBe("revele");
    expect(answered.stats.pokerRight).toBe(1);
    expect(act(answered, { type: "poker-answer", game: hand.id, call, bet: 2 }, ctx()).error?.status).toBe(409);
  });

  it("rolls the dice on the server and counts them", () => {
    const table = run(initialTable(), { type: "dice", dice: 2, rolls: 100 });
    expect(table.diceLast?.results).toHaveLength(100);
    expect(table.dice.two.reduce((a, b) => a + b, 0)).toBe(100);
    expect(table.stats.diceRolled).toBe(200);
  });

  it("keeps the dice's faces, and opens a save from before they existed", () => {
    const table = run(initialTable(), { type: "dice", dice: 2, rolls: 1 });
    const faces = viewOf(table, deck).diceLast?.faces;
    expect(faces).toHaveLength(2);
    expect(faces![0] + faces![1]).toBe(table.diceLast!.results[0]);
    const withLast = (diceLast: unknown) => parseTable({ ...JSON.parse(JSON.stringify(initialTable())), diceLast }, deck).diceLast;
    expect(withLast({ dice: 2, results: [7] })).toEqual({ dice: 2, results: [7], faces: undefined });
    expect(withLast({ dice: 2, results: [7], faces: [3, 4] })?.faces).toEqual([3, 4]);
    for (const faces of [[3], [3, 4, 1], [7, 0], [1, 2], "34", null]) {
      expect(withLast({ dice: 2, results: [7], faces })?.faces).toBeUndefined();
    }
    expect(withLast({ dice: 1, results: [4], faces: [4] })?.faces).toEqual([4]);
    expect(withLast({ dice: 2, results: [5, 7], faces: [3, 4] })?.faces).toEqual([3, 4]);
  });

  it("spins the roulette for a card of the period chosen, never taking the last chip", () => {
    const table = run(initialTable(), { type: "roulette", period: "2027-2046" });
    expect(table.chips).toBe(START_CHIPS - ROULETTE_COST);
    const card = deck.find((c) => c.id === table.roulette!.card)!;
    expect(card.kind).toBe("futur");
    expect(table.collection[card.id]).toBeDefined();
    const poor = act({ ...initialTable(), chips: ROULETTE_COST }, { type: "roulette", period: "2006-2016" }, ctx());
    expect(poor.error?.status).toBe(400);
  });

  it("pays a coherent jackpot with a legendary card, and unlocks « Collectionneur légendaire »", () => {
    // Seeds are tried until the reels line up: the chance is one in five.
    let result = act(initialTable(), { type: "jackpot" }, ctx(0));
    for (let seed = 1; !result.table.jackpot?.card; seed += 1) result = act(initialTable(), { type: "jackpot" }, ctx(seed));
    const id = result.table.jackpot!.card!;
    expect(result.table.collection[id]).toEqual({ copies: 1, legendary: true });
    expect(result.table.chips).toBe(START_CHIPS - JACKPOT_COST);
    expect(result.unlocked).toContain("collectionneur-legendaire");
  });

  it("pays the hidden 777 and the golden die once each", () => {
    const once = run(initialTable(), { type: "egg", which: "code" }, { type: "egg", which: "die" }, { type: "egg", which: "code" }, { type: "egg", which: "die" });
    expect(once.chips).toBe(START_CHIPS + 2 * EGG_BONUS);
  });

  it("brings over an old browser save once, with its chips capped", () => {
    const legacy = { v: 1, chips: 9999, collection: [deck[0].id, "inconnue"], memory: { "espace:reel": { right: 2, wrong: 1 } }, history: [], mode: "hasard", sound: true, egg: true, guideSeen: true, round: { number: 3 } };
    const imported = act(initialTable(), { type: "import", legacy }, ctx(1, true)).table;
    expect(imported.chips).toBeLessThanOrEqual(40);
    expect(Object.keys(imported.collection)).toEqual([deck[0].id]);
    expect(imported.memory["espace:reel"]).toEqual({ right: 2, wrong: 1 });
    // Effects are now on by default for every visitor (the user's choice of 4 December), the old save included.
    expect(imported.sound).toBe(true);
    expect(act(initialTable(), { type: "import", legacy }, ctx(1, false)).error?.status).toBe(400);
    expect(fromLegacy("garbage", deck).chips).toBe(START_CHIPS);
  });
});

describe("reading a saved game", () => {
  it("survives anything stored, and starts fresh from garbage (a corrupted save)", () => {
    for (const raw of [null, 3, "x", [], { v: 2 }, { v: 2, chips: -4, collection: "no", round: { number: "x" }, poker: { id: 1 }, dice: { one: [1] } }, { v: 1 }]) {
      const table = parseTable(raw, deck);
      expect(table.chips).toBeGreaterThanOrEqual(1);
      expect(table.round.phase).toBe("mise");
      expect(table.dice.one).toHaveLength(6);
    }
  });

  it("gives back a game in progress exactly, and drops unknown cards", () => {
    let table = run(initialTable(), { type: "deal" });
    table = act(table, { type: "bet", game: table.round.game!, guess: "reel", bet: 2 }, ctx()).table;
    table = run(table, { type: "poker-deal" }, { type: "dice", dice: 1, rolls: 10 }, { type: "roulette", period: "2006-2016" }, { type: "jackpot" });
    const stored = JSON.parse(JSON.stringify({ ...table, collection: { ...table.collection, "nulle-part": { copies: 2, legendary: true } } }));
    expect(parseTable(stored, deck)).toEqual(table);
  });
});

describe("what the browser sees", () => {
  it("never shows the answer before the visitor has answered", () => {
    const dealt = run(initialTable(), { type: "deal" }, { type: "poker-deal" });
    const view = viewOf(dealt, deck);
    expect(view.round.current?.kind).toBeNull();
    expect(view.round.current?.why).toBeNull();
    expect(view.poker?.variant).toBeNull();
    expect(JSON.stringify(view)).not.toContain(dealt.poker!.variant);
    expect(JSON.stringify(view.round)).not.toContain(`"kind":"${kindOf(dealt)}"`);
    expect(view).not.toHaveProperty("spent");

    const answered = act(dealt, { type: "bet", game: dealt.round.game!, guess: "reel", bet: 1 }, ctx()).table;
    const after = viewOf(answered, deck);
    expect(after.round.current?.kind).toBe(kindOf(dealt));
    expect(after.round.current?.why).toBeTruthy();
  });
});

describe("the casino's music and sound effects settings", () => {
  it("start a new visitor with quiet music and the effects on (the user's choice of 4 December)", () => {
    const table = initialTable();
    expect([table.music, table.musicVolume, table.sound, table.sfxVolume]).toEqual([true, 25, true, 80]);
  });

  it("load an older save with quiet music on, the effects volume at 80, and the effects switch as it was", () => {
    for (const sound of [true, false]) {
      const old = { ...initialTable(), sound } as Record<string, unknown>;
      delete old.music;
      delete old.musicVolume;
      delete old.sfxVolume;
      const table = parseTable(JSON.parse(JSON.stringify(old)), deck);
      expect(table.music).toBe(true);
      expect(table.musicVolume).toBe(25);
      expect(table.sfxVolume).toBe(80);
      expect(table.sound).toBe(sound);
    }
  });

  it("keep the music off for a visitor who turned it off", () => {
    expect(parseTable(JSON.parse(JSON.stringify({ ...initialTable(), music: false })), deck).music).toBe(false);
  });

  it("keep the volumes between 0 and 100 when a save says otherwise", () => {
    const table = parseTable({ ...initialTable(), musicVolume: 300, sfxVolume: -5 }, deck);
    expect(table.musicVolume).toBe(100);
    expect(table.sfxVolume).toBe(0);
  });

  it("change with the « audio » action, one setting at a time", () => {
    expect(parseAction({ type: "audio", music: true })).toEqual({ type: "audio", music: true });
    expect(parseAction({ type: "audio", musicVolume: 140 })).toEqual({ type: "audio", musicVolume: 100 });
    expect(parseAction({ type: "audio", sfxVolume: 12.6 })).toEqual({ type: "audio", sfxVolume: 13 });
    expect(parseAction({ type: "audio", musicVolume: "fort" })).toBeNull();
    expect(parseAction({ type: "audio" })).toBeNull();
    const table = run(initialTable(), { type: "audio", music: true }, { type: "audio", musicVolume: 70 }, { type: "audio", sfxVolume: 20 });
    expect([table.music, table.musicVolume, table.sfxVolume, table.sound]).toEqual([true, 70, 20, true]);
    expect(viewOf(table, deck).musicVolume).toBe(70);
  });
});
