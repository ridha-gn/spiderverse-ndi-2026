import { describe, expect, it } from "vitest";
import { seeded } from "../../(app)/table/_lib/rng";
import {
  JACKPOT_CREDIT,
  JACKPOT_KEYS,
  JACKPOT_START_FOCUS,
  LEVER_PULL,
  PULL_SECONDS,
  REEL_IDS,
  REEL_SLOTS,
  separateNeighbours,
  REEL_STOPS,
  jackpotControls,
  jackpotKey,
  jackpotRefusedScreen,
  jackpotScreen,
  jackpotWords,
  landingSlot,
  planPull,
  pullPoseAt,
  reelAngle,
  reelStrips,
  reelValuesOf,
  type JackpotCard,
  type JackpotState,
  type PullPose,
} from "./casino-jackpot";
import { REFUSED_BIG } from "./casino-tables";

const TAU = Math.PI * 2;
const NB = " ";
const SLOT = TAU / REEL_SLOTS;
const pose = (): PullPose => ({ lever: 0, reels: [0, 0, 0], blur: [false, false, false] });
/** The distance between two angles modulo 2π, in [0, π]. */
const apart = (a: number, b: number) => {
  const d = (((a - b) % TAU) + TAU) % TAU;
  return Math.min(d, TAU - d);
};
const randomFrom = (rand: () => number): [number, number, number] => [0, 1, 2].map(() => Math.floor(rand() * REEL_SLOTS)) as [number, number, number];

const ROOMS: Record<string, string> = { espace: "Salle Espace", sante: "Salle Santé", numerique: "Salle Numérique" };
const roomName = (slug: string) => ROOMS[slug] ?? slug;
const card = (id: string, room: string, year: number, kind: "reel" | "futur", title: string, impact: string): JackpotCard => ({
  id,
  room,
  roomName: roomName(room),
  year,
  title,
  kind,
  rarity: "commune",
  impact,
});
const cards: JackpotCard[] = [
  card("a", "espace", 2008, "reel", "Premier atterrissage", "Un robot se pose sur Mars"),
  card("b", "sante", 2012, "reel", "Un vaccin", "Des millions de vies protégées"),
  card("c", "numerique", 2040, "futur", "Une ville douce", "Des rues rendues aux piétons"),
];

describe("the jackpot's keys and controls", () => {
  it("pulls the lever with Space, Enter and NumpadEnter, and leaves E to the visit", () => {
    for (const code of ["Space", "Enter", "NumpadEnter"]) expect(jackpotKey(code)).toEqual({ type: "pull" });
    expect(jackpotKey("KeyE")).toBeNull();
    expect(jackpotKey("Digit1")).toBeNull();
  });
  it("has one control, the lever, off while busy", () => {
    expect(jackpotControls(false)).toEqual([
      { id: "levier", label: "Tirer le levier", short: "Tirer le levier", detail: `Miser 2${NB}jetons`, pressed: null, disabled: false },
    ]);
    expect(jackpotControls(true)[0].disabled).toBe(true);
    expect(JACKPOT_START_FOCUS).toBe("levier");
  });
  it("says its keys and its machine's credit with non-breaking spaces", () => {
    expect(JACKPOT_KEYS).toBe(`Entrée / Espace${NB}: tirer le levier · E${NB}: quitter`);
    expect(JACKPOT_CREDIT).toBe(`Machine${NB}: «${NB}Slot-machine${NB}», nermin, CC BY 4.0`);
  });
});

describe("the reels' strips", () => {
  it("shows the room's name, the year and the impact at the payline", () => {
    expect(REEL_IDS).toEqual(["room", "year", "impact"]);
    expect(reelValuesOf({ room: "sante", year: 2012, impact: "Des millions de vies protégées" }, roomName)).toEqual({
      room: "Salle Santé",
      year: "2012",
      impact: "Des millions de vies protégées",
    });
  });
  it("gives every reel 20 entries from the deck's values, the same each time, never two equal neighbours", () => {
    const strips = reelStrips(cards, roomName);
    expect(reelStrips(cards, roomName)).toEqual(strips);
    for (const id of REEL_IDS) {
      expect(strips[id]).toHaveLength(REEL_SLOTS);
      for (let slot = 0; slot < REEL_SLOTS; slot++) expect(strips[id][slot]).not.toBe(strips[id][(slot + 1) % REEL_SLOTS]);
    }
    expect(new Set(strips.room)).toEqual(new Set(["Salle Espace", "Salle Santé", "Salle Numérique"]));
    expect(new Set(strips.year)).toEqual(new Set(["2008", "2012", "2040"]));
    expect(new Set(strips.impact)).toEqual(new Set(cards.map((c) => c.impact)));
    expect(strips.room[19]).not.toBe(strips.room[0]);
  });
  it("never puts two equal values side by side, round the drum, for any number of distinct values from 2 to 30", () => {
    for (let n = 2; n <= 30; n++) {
      const deck = Array.from({ length: n }, (_, i) => ({ room: `r${i}`, year: 2000 + i, impact: `i${i}` }));
      const strips = reelStrips(deck, (slug) => slug);
      for (const id of REEL_IDS) {
        expect(strips[id]).toHaveLength(REEL_SLOTS);
        for (let slot = 0; slot < REEL_SLOTS; slot++) expect(strips[id][slot]).not.toBe(strips[id][(slot + 1) % REEL_SLOTS]);
      }
    }
  });
  it("fills a reel with its only value when the deck has one", () => {
    const strips = reelStrips([cards[0]], roomName);
    expect(strips.room).toEqual(Array(REEL_SLOTS).fill("Salle Espace"));
  });
  it("lands each reel on the slot opposite the one showing at launch", () => {
    expect(landingSlot(0)).toBe(10);
    expect(landingSlot(15)).toBe(5);
  });
  it("places slot k at k · 2π / 20", () => {
    expect(reelAngle(0)).toBe(0);
    expect(reelAngle(5)).toBeCloseTo(Math.PI / 2, 12);
  });
});

describe("the pull", () => {
  it("lasts 3 s, the reels stopping left to right by then", () => {
    expect(PULL_SECONDS).toBe(3);
    expect(LEVER_PULL).toBe(0.9);
    expect(REEL_STOPS[0]).toBeLessThan(REEL_STOPS[1]);
    expect(REEL_STOPS[1]).toBeLessThan(REEL_STOPS[2]);
    expect(REEL_STOPS[2]).toBeLessThanOrEqual(PULL_SECONDS);
  });
  it("starts from the slots showing, the lever up", () => {
    const rand = seeded(11);
    for (let seed = 0; seed < 20; seed++) {
      const from = randomFrom(rand);
      const out = pose();
      expect(pullPoseAt(planPull(from, seed), 0, out)).toBe(false);
      for (let i = 0; i < 3; i++) expect(out.reels[i]).toBeCloseTo(reelAngle(from[i]), 12);
      expect(out.lever).toBe(0);
    }
  });
  it("ends, for 100 seeds, with each reel on its landing slot, the lever back and no blur", () => {
    const rand = seeded(7);
    for (let seed = 0; seed < 100; seed++) {
      const from = randomFrom(rand);
      const plan = planPull(from, seed);
      const out = pose();
      expect(pullPoseAt(plan, PULL_SECONDS, out)).toBe(true);
      for (let i = 0; i < 3; i++) expect(apart(out.reels[i], reelAngle(landingSlot(from[i])))).toBeLessThan(1e-6);
      expect(Math.abs(out.lever)).toBeLessThan(1e-6);
      expect(out.blur).toEqual([false, false, false]);
      // At least two full turns forward, plus the half turn to the opposite slot.
      for (let i = 0; i < 3; i++) expect(out.reels[i] - reelAngle(from[i])).toBeGreaterThanOrEqual(2 * TAU + Math.PI - 1e-6);
    }
  });
  it("is the same pull for the same seed", () => {
    expect(planPull([3, 8, 14], 5)).toEqual(planPull([3, 8, 14], 5));
  });
  it("brings each reel to rest at its stop time, left before middle before right", () => {
    const rand = seeded(3);
    for (let seed = 0; seed < 100; seed++) {
      const from = randomFrom(rand);
      const plan = planPull(from, seed);
      const end = pose();
      pullPoseAt(plan, PULL_SECONDS, end);
      const out = pose();
      for (let i = 0; i < 3; i++) {
        // Still moving a little before its stop, at rest from it on.
        pullPoseAt(plan, REEL_STOPS[i] - 0.05, out);
        expect(Math.abs(out.reels[i] - end.reels[i])).toBeGreaterThan(1e-6);
        for (const t of [REEL_STOPS[i], REEL_STOPS[i] + 0.01, (REEL_STOPS[i] + PULL_SECONDS) / 2]) {
          pullPoseAt(plan, t, out);
          expect(out.reels[i]).toBe(end.reels[i]);
          expect(out.blur[i]).toBe(false);
          // The reels on its right are still turning until their own stop.
          for (let j = i + 1; j < 3; j++) if (t < REEL_STOPS[j]) expect(out.reels[j]).not.toBe(end.reels[j]);
        }
      }
      expect(pullPoseAt(plan, REEL_STOPS[2] - 0.01, out)).toBe(false);
      expect(pullPoseAt(plan, REEL_STOPS[2], out)).toBe(true);
    }
  });
  it("turns the reels forward only, past their stop by under 0.3 slot, then settles back", () => {
    const rand = seeded(5);
    for (let seed = 0; seed < 100; seed++) {
      const from = randomFrom(rand);
      const plan = planPull(from, seed);
      const end = pose();
      pullPoseAt(plan, PULL_SECONDS, end);
      const out = pose();
      const top = [-Infinity, -Infinity, -Infinity];
      const last = from.map(reelAngle);
      let blurred = [false, false, false];
      let backwardsEarly = 0; // steps back before the reel passed its stop
      let tooFarBack = 0; // steps more than 0.3 slot behind the furthest it went
      for (let t = 0; t <= PULL_SECONDS + 1e-9; t += 0.002) {
        pullPoseAt(plan, t, out);
        for (let i = 0; i < 3; i++) {
          const a = out.reels[i];
          if (top[i] < end.reels[i] && a < last[i] - 1e-12) backwardsEarly++;
          top[i] = Math.max(top[i], a);
          if (a < top[i] - 0.3 * SLOT) tooFarBack++;
          last[i] = a;
        }
        blurred = blurred.map((b, i) => b || out.blur[i]);
      }
      expect(backwardsEarly).toBe(0);
      expect(tooFarBack).toBe(0);
      for (let i = 0; i < 3; i++) {
        expect(top[i]).toBeGreaterThan(end.reels[i]); // it did overshoot
        expect(top[i] - end.reels[i]).toBeLessThanOrEqual(0.3 * SLOT);
      }
      expect(blurred).toEqual([true, true, true]);
    }
  });
  it("starts the reels about 0.3 s after the pull", () => {
    const plan = planPull([0, 0, 0], 1);
    const out = pose();
    pullPoseAt(plan, 0.2, out);
    expect(out.reels).toEqual([0, 0, 0]);
    pullPoseAt(plan, 0.6, out);
    for (let i = 0; i < 3; i++) expect(out.reels[i]).toBeGreaterThan(0);
  });
  it("blurs a reel exactly while it turns faster than 3 slots a second", () => {
    const plan = planPull([2, 9, 17], 4);
    const out = pose();
    const before = pose();
    const dt = 1e-4;
    for (let t = 0.01; t < PULL_SECONDS; t += 0.013) {
      pullPoseAt(plan, t - dt, before);
      pullPoseAt(plan, t, out);
      for (let i = 0; i < 3; i++) {
        const speed = Math.abs(out.reels[i] - before.reels[i]) / dt / SLOT;
        if (speed > 3.2) expect(out.blur[i]).toBe(true);
        if (speed < 2.8) expect(out.blur[i]).toBe(false);
      }
    }
  });
  it("pulls the lever down fully, then springs it back a little past its rest", () => {
    for (let seed = 0; seed < 20; seed++) {
      const plan = planPull([1, 2, 3], seed);
      const out = pose();
      let low = Infinity;
      let high = -Infinity;
      let highAt = 0;
      for (let t = 0; t <= PULL_SECONDS + 1e-9; t += 0.002) {
        pullPoseAt(plan, t, out);
        low = Math.min(low, out.lever);
        if (out.lever > high) {
          high = out.lever;
          highAt = t;
        }
      }
      expect(high).toBeGreaterThanOrEqual(LEVER_PULL - 0.01);
      expect(high).toBeLessThanOrEqual(LEVER_PULL + 1e-9);
      expect(highAt).toBeGreaterThan(0.15);
      expect(highAt).toBeLessThan(0.35);
      expect(low).toBeLessThan(0); // the spring past its rest
      expect(low).toBeGreaterThanOrEqual(-0.08);
      pullPoseAt(plan, 0.9, out);
      expect(out.lever).toBe(0);
    }
  });
  it("refuses slots off the drum", () => {
    expect(() => planPull([0, 20, 3], 1)).toThrow(/slot/);
    expect(() => planPull([0, 1.5, 3], 1)).toThrow(/slot/);
    expect(() => planPull([-1, 1, 3], 1)).toThrow(/slot/);
  });
});

describe("the jackpot's screen and words", () => {
  const before: JackpotState = { cards, roomName, result: null };
  const win: JackpotState = {
    cards,
    roomName,
    result: {
      reels: { room: "espace", year: 2008, impact: "Un robot se pose sur Mars" },
      card: "a",
      from: { room: "a", year: "a", impact: "a" },
      won: { card: "a", isNew: true, legendary: true, points: 0 },
    },
  };
  const miss: JackpotState = {
    cards,
    roomName,
    result: {
      reels: { room: "sante", year: 2040, impact: "Un robot se pose sur Mars" },
      card: null,
      from: { room: "b", year: "c", impact: "a" },
      won: null,
    },
  };

  it("gives the chance and the cost before any pull", () => {
    expect(jackpotScreen(before)).toEqual({
      title: "Jackpot Souvenir",
      heading: "Salle · Année · Impact",
      big: "1 chance sur 5",
      lines: [`Mise${NB}: 2${NB}jetons`, `Jetons virtuels${NB}: aucun argent réel`],
      card: null,
    });
    const words = jackpotWords(before);
    expect(words).toContain("1 chance sur 5");
    expect(words).toContain(`2${NB}jetons`);
  });
  it("shows the legendary card won, the reels, the explanation and the gain", () => {
    const screen = jackpotScreen(win);
    expect(screen.heading).toBe(`Jackpot${NB}!`);
    expect(screen.big).toBe("Premier atterrissage");
    expect(screen.lines).toEqual([
      "Salle Espace · 2008 · Un robot se pose sur Mars",
      `Combinaison cohérente${NB}: la salle, l’année et l’impact sont ceux de «${NB}Premier atterrissage${NB}».`,
      `Nouvelle carte, en édition légendaire${NB}!`,
    ]);
    expect(screen.card).toEqual({ title: "Premier atterrissage", year: 2008, roomName: "Salle Espace", futur: false });
    const words = jackpotWords(win);
    expect(words).toContain("Salle Espace");
    expect(words).toContain("2008");
    expect(words).toContain("Combinaison cohérente");
    expect(words).toContain(`«${NB}Premier atterrissage${NB}» rejoint votre collection, en édition légendaire.`);
  });
  it("marks an imagined card won as a souvenir of the future", () => {
    const futur: JackpotState = {
      ...win,
      result: { reels: { room: "numerique", year: 2040, impact: "Des rues rendues aux piétons" }, card: "c", from: { room: "c", year: "c", impact: "c" }, won: { card: "c", isNew: false, legendary: false, points: 3 } },
    };
    expect(jackpotScreen(futur).card).toEqual({ title: "Une ville douce", year: 2040, roomName: "Salle Numérique", futur: true });
    expect(jackpotScreen(futur).lines[2]).toBe(`Doublon${NB}: +3 points de collection`);
    expect(jackpotWords(futur)).toContain(`Vous aviez déjà «${NB}Une ville douce${NB}»${NB}: ce doublon vous rapporte 3 points de collection.`);
  });
  it("shows a miss: the three values and where each came from, no card", () => {
    const screen = jackpotScreen(miss);
    expect(screen.heading).toBe("Pas de combinaison");
    expect(screen.big).toBe("Salle Santé · 2040 · Un robot se pose sur Mars");
    expect(screen.card).toBeNull();
    expect(screen.lines).toHaveLength(1);
    expect(screen.lines[0]).toContain(`Pas de combinaison${NB}:`);
    expect(screen.lines[0]).toContain(`«${NB}Premier atterrissage${NB}»`);
    expect(screen.lines[0]).toContain(`«${NB}Une ville douce${NB}»`);
    const words = jackpotWords(miss);
    expect(words).toContain("Salle Santé");
    expect(words).toContain(`Pas de combinaison${NB}:`);
    expect(words).not.toContain("collection");
  });
  it("leaves the explanation out, without throwing, when a card is not in the deck", () => {
    const lost: JackpotState = { ...miss, result: { ...miss.result!, from: { room: "b", year: "zz", impact: "a" } } };
    const screen = jackpotScreen(lost);
    expect(screen.heading).toBe("Pas de combinaison");
    expect(screen.big).toBe("Salle Santé · 2040 · Un robot se pose sur Mars");
    expect(screen.lines).toEqual([]);
    expect(jackpotWords(lost)).toContain("Salle Santé");
    const gone: JackpotState = { ...win, result: { ...win.result!, card: "zz", from: { room: "zz", year: "zz", impact: "zz" } } };
    const shown = jackpotScreen(gone);
    expect(shown.heading).toBe(`Jackpot${NB}!`);
    expect(shown.card).toBeNull();
    expect(shown.big).toBe("Salle Espace · 2008 · Un robot se pose sur Mars");
    expect(() => jackpotWords(gone)).not.toThrow();
  });
  it("shows a refused pull with the server's message", () => {
    const message = "Le jackpot coûte 2 jetons et vous en laisse au moins un : il vous en faut 3.";
    expect(jackpotRefusedScreen(message)).toEqual({ title: "Jackpot Souvenir", heading: "Salle · Année · Impact", big: REFUSED_BIG, lines: [message], card: null });
  });
  it("writes French with non-breaking spaces before : ! ? and inside « »", () => {
    const texts: string[] = [JACKPOT_KEYS, JACKPOT_CREDIT, ...jackpotControls(false).flatMap((c) => [c.label, c.short, c.detail ?? ""])];
    for (const state of [before, win, miss]) {
      const screen = jackpotScreen(state);
      texts.push(jackpotWords(state), screen.title, screen.heading, screen.big, ...screen.lines);
    }
    for (const text of texts) {
      expect(text).not.toMatch(/ [:;!?»]/);
      expect(text).not.toMatch(/« /);
    }
  });
});

describe("separateNeighbours", () => {
  const strip = ["a", "b", "c", "d", "e"];
  const filled = (...at: [number, string][]) => {
    const entries = Array.from({ length: REEL_SLOTS }, (_, k) => strip[k % 5]);
    for (const [k, v] of at) entries[k] = v;
    return entries;
  };
  it("leaves a landing slot with different neighbours alone", () => {
    expect(separateNeighbours(filled([5, "z"]), 5, strip)).toEqual([]);
  });
  it("repaints a neighbour that says the same, with a value differing from both its neighbours", () => {
    const entries = filled([5, "b"]); // slot 4 = "e", slot 6 = "b": slot 6 doubles
    const [[slot, value]] = separateNeighbours(entries, 5, strip);
    expect(slot).toBe(6);
    expect(value).not.toBe("b");
    expect(value).not.toBe(entries[7]);
  });
  it("handles both neighbours and the seam", () => {
    const entries = filled([0, "x"], [1, "x"], [19, "x"]);
    const repaints = separateNeighbours(entries, 0, strip);
    expect(repaints.map(([slot]) => slot).sort((a, b) => a - b)).toEqual([1, 19]);
    for (const [, value] of repaints) expect(value).not.toBe("x");
  });
  it("leaves a strip of fewer than 3 distinct values", () => {
    expect(separateNeighbours(Array(REEL_SLOTS).fill("a"), 3, ["a", "b"])).toEqual([]);
  });
});
