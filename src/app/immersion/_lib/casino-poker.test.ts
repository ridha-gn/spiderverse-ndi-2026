import { describe, expect, it } from "vitest";
import { seeded } from "../../(app)/table/_lib/rng";
import {
  FELT,
  POKER_BET_SPOT,
  POKER_DEAL_SPOT,
  POKER_KEYS,
  POKER_STACK,
  POKER_TABLE,
  POKER_ZONES,
  clampToFelt,
  insideFelt,
  nextBet,
  pokerControlIntent,
  pokerControls,
  pokerFace,
  pokerFootprint,
  pokerChipSpot,
  POKER_CARD,
  POKER_CHIP,
  pokerKey,
  pokerRefusedScreen,
  pokerScreen,
  pokerIdleScreen,
  pokerCardMove,
  pokerDragEnd,
  POKER_KEEP_OUT,
  pokerCardClear,
  POKER_SHOE,
  POKER_HOUSE,
  CLICK_SLOP,
  pokerStartFocus,
  pokerWords,
  zoneAt,
  type PokerCardInfo,
  type PokerControlId,
  type PokerState,
} from "./casino-poker";
import { REFUSED_BIG } from "./casino-tables";
import { pokerHint, statement, type PokerVariant } from "../../(app)/table/_lib/games/poker";

const NB = " ";

const REAL: PokerCardInfo = { title: "Premier vaccin à ARN messager autorisé", roomName: "Salle Santé", year: 2020, kind: "reel", rarity: "rare", seed: null };
const FUTURE: PokerCardInfo = { title: "Une ville douce", roomName: "Salle Ville", year: 2041, kind: "futur", rarity: "epique", seed: "Les rues apaisées de Pontevedra." };

function state(card: PokerCardInfo, variant: PokerVariant, claim: number, revealed: { right: boolean; bet: number; gain: number; credit?: boolean } | null, hint = false): PokerState {
  return {
    hand: {
      statement: statement({ variant, claim }, card.title),
      imagined: variant === "vrai-futur" || variant === "bluff-imagine",
      claim,
      phase: revealed ? "revele" : "annonce",
      variant: revealed ? variant : null,
      outcome: revealed ? { right: revealed.right, bet: revealed.bet, gain: revealed.gain, credit: revealed.credit ?? false } : null,
    },
    card,
    bet: 2,
    hint,
  };
}

/** Every French text of a screen, one string. */
const texts = (s: { title: string; heading: string; big: string; lines: string[] }) => [s.title, s.heading, s.big, ...s.lines];

describe("the felt", () => {
  it("is the oval inside the rail, 2 × 1.1 m", () => {
    expect(FELT).toEqual({ rx: 1.0, rz: 0.55 });
  });

  it("finds each zone's call at its centre, and none at the felt's centre or at the dealing spot", () => {
    for (const call of ["crois", "bluff"] as const) expect(zoneAt(POKER_ZONES[call].x, POKER_ZONES[call].z)).toBe(call);
    expect(zoneAt(0, 0)).toBeNull();
    expect(zoneAt(POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z)).toBeNull();
    expect(zoneAt(POKER_BET_SPOT.x, POKER_BET_SPOT.z)).toBeNull();
  });

  it("puts the two zones side by side on the visitor's half, « Je te crois » on the left, inside the felt", () => {
    const { crois, bluff } = POKER_ZONES;
    expect(crois.x).toBeLessThan(0);
    expect(bluff.x).toBeGreaterThan(0);
    for (const zone of [crois, bluff]) {
      expect(zone.z - zone.d / 2).toBeGreaterThan(0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) expect(insideFelt(zone.x + (sx * zone.w) / 2, zone.z + (sz * zone.d) / 2, 0.02)).toBe(true);
    }
    expect(crois.x + crois.w / 2).toBeLessThan(bluff.x - bluff.w / 2);
  });

  it("keeps the stack, the bet spot and the dealing spot on the felt, clear of the zones", () => {
    for (const spot of [POKER_STACK, POKER_BET_SPOT, POKER_DEAL_SPOT]) {
      expect(insideFelt(spot.x, spot.z, 0.04)).toBe(true);
      expect(zoneAt(spot.x, spot.z)).toBeNull();
    }
  });

  it("lays the bet chips in a zone's inner front corner, clear of a card on its middle, or on the bet's spot", () => {
    expect(pokerChipSpot(null)).toEqual({ x: POKER_BET_SPOT.x, z: POKER_BET_SPOT.z });
    for (const call of ["crois", "bluff"] as const) {
      const spot = pokerChipSpot(call);
      const zone = POKER_ZONES[call];
      expect(zoneAt(spot.x, spot.z)).toBe(call);
      expect(Math.abs(spot.x - zone.x)).toBeGreaterThan(POKER_CARD.w / 2 + POKER_CHIP.r);
      expect(Math.abs(spot.x)).toBeLessThan(Math.abs(zone.x));
    }
  });

  it("clamps any point inside the ellipse, less the margin, and leaves a point inside alone", () => {
    const rand = seeded(7);
    for (let i = 0; i < 500; i += 1) {
      const x = (rand() - 0.5) * 6;
      const z = (rand() - 0.5) * 6;
      const p = clampToFelt(x, z, 0.08);
      expect((p.x / (FELT.rx - 0.08)) ** 2 + (p.z / (FELT.rz - 0.08)) ** 2).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(clampToFelt(0.1, -0.2, 0.05)).toEqual({ x: 0.1, z: -0.2 });
    expect(clampToFelt(0, 0, 0.05)).toEqual({ x: 0, z: 0 });
  });

  it("covers the oval table and its screen in the room's footprint, for any turn", () => {
    for (const turn of [0, 0.7, 2.09, -2.5]) {
      const box = pokerFootprint({ x: -5, z: -4.8 }, turn);
      for (let k = 0; k < 64; k += 1) {
        const a = (k / 64) * Math.PI * 2;
        const lx = POKER_TABLE.rx * Math.cos(a);
        const lz = POKER_TABLE.rz * Math.sin(a);
        const x = -5 + lx * Math.cos(turn) + lz * Math.sin(turn);
        const z = -4.8 - lx * Math.sin(turn) + lz * Math.cos(turn);
        expect(x).toBeGreaterThanOrEqual(box.x0);
        expect(x).toBeLessThanOrEqual(box.x1);
        expect(z).toBeGreaterThanOrEqual(box.z0);
        expect(z).toBeLessThanOrEqual(box.z1);
      }
    }
    expect(POKER_TABLE.rx * 2).toBeCloseTo(2.3, 5);
    expect(POKER_TABLE.rz * 2).toBeCloseTo(1.35, 5);
  });
});

describe("the controls and the keys", () => {
  const ids = (phase: "aucune" | "annonce" | "revele", bet = 1, max = 3, busy = false) => pokerControls(phase, bet, max, busy);
  const byId = (list: ReturnType<typeof ids>, id: PokerControlId) => list.find((c) => c.id === id)!;

  it("names the seven controls in French", () => {
    expect(ids("annonce").map((c) => [c.id, c.short])).toEqual([
      ["donner", "Nouvelle main"],
      ["mise-1", `1${NB}jeton`],
      ["mise-2", `2${NB}jetons`],
      ["mise-3", `3${NB}jetons`],
      ["crois", "Je te crois"],
      ["bluff", "Je détecte un bluff"],
      ["indice", "Indice"],
    ]);
  });

  it("disables the bets above the maximum, and presses the bet chosen", () => {
    const list = ids("annonce", 1, 1);
    expect(byId(list, "mise-1").disabled).toBe(false);
    expect(byId(list, "mise-2").disabled).toBe(true);
    expect(byId(list, "mise-3").disabled).toBe(true);
    const two = ids("annonce", 2, 3);
    expect([1, 2, 3].map((k) => byId(two, `mise-${k}` as PokerControlId).pressed)).toEqual([false, true, false]);
  });

  it("answers only in « annonce », and deals only outside it", () => {
    for (const phase of ["aucune", "revele"] as const) {
      for (const id of ["crois", "bluff", "indice", "mise-1"] as const) expect(byId(ids(phase), id).disabled, `${phase} ${id}`).toBe(true);
      expect(byId(ids(phase), "donner").disabled).toBe(false);
    }
    for (const id of ["crois", "bluff", "indice", "mise-1"] as const) expect(byId(ids("annonce"), id).disabled).toBe(false);
    expect(byId(ids("annonce"), "donner").disabled).toBe(true);
  });

  it("disables everything while busy", () => {
    for (const c of ids("annonce", 1, 3, true)) expect(c.disabled, c.id).toBe(true);
    for (const c of ids("revele", 1, 3, true)) expect(c.disabled, c.id).toBe(true);
  });

  it("starts on « Je te crois » during an announcement, on « Nouvelle main » otherwise", () => {
    expect(pokerStartFocus("annonce")).toBe("crois");
    expect(pokerStartFocus("aucune")).toBe("donner");
    expect(pokerStartFocus("revele")).toBe("donner");
  });

  it("reads N, 1 2 3, C, B, the arrows, Entrée and Espace; never E", () => {
    expect(pokerKey("KeyN")).toEqual({ type: "deal" });
    expect(pokerKey("Digit2")).toEqual({ type: "bet", bet: 2 });
    expect(pokerKey("Numpad3")).toEqual({ type: "bet", bet: 3 });
    expect(pokerKey("Digit1")).toEqual({ type: "bet", bet: 1 });
    expect(pokerKey("KeyC")).toEqual({ type: "answer", call: "crois" });
    expect(pokerKey("KeyB")).toEqual({ type: "answer", call: "bluff" });
    expect(pokerKey("ArrowLeft")).toEqual({ type: "move", by: -1 });
    expect(pokerKey("ArrowRight")).toEqual({ type: "move", by: 1 });
    expect(pokerKey("Space")).toEqual({ type: "activate" });
    expect(pokerKey("Enter")).toEqual({ type: "activate" });
    expect(pokerKey("KeyE")).toBeNull();
    expect(pokerKey("Digit4")).toBeNull();
  });

  it("turns each control into its intent", () => {
    expect(pokerControlIntent("donner")).toEqual({ type: "deal" });
    expect(pokerControlIntent("mise-3")).toEqual({ type: "bet", bet: 3 });
    expect(pokerControlIntent("crois")).toEqual({ type: "answer", call: "crois" });
    expect(pokerControlIntent("bluff")).toEqual({ type: "answer", call: "bluff" });
    expect(pokerControlIntent("indice")).toEqual({ type: "hint" });
  });

  it("cycles the bet from 1 to the maximum when the stack is clicked", () => {
    expect(nextBet(1, 3)).toBe(2);
    expect(nextBet(3, 3)).toBe(1);
    expect(nextBet(1, 1)).toBe(1);
    expect(nextBet(2, 2)).toBe(1);
    expect(nextBet(3, 2)).toBe(1);
  });

  it("says its keys in French, with non-breaking spaces", () => {
    expect(POKER_KEYS).toContain(`N${NB}: nouvelle main`);
    expect(POKER_KEYS).toContain(`C${NB}: je te crois`);
    expect(POKER_KEYS).toContain(`B${NB}: bluff`);
    expect(POKER_KEYS).toContain(`E${NB}: quitter`);
  });
});

describe("the card's face", () => {
  it("hides the year and the kind until the card is revealed", () => {
    expect(pokerFace(REAL, false)).toEqual({ title: REAL.title, roomName: "Salle Santé", rarity: "Rare", year: null, kind: null });
    expect(pokerFace(FUTURE, true)).toEqual({ title: FUTURE.title, roomName: "Salle Ville", rarity: "Épique", year: 2041, kind: "futur" });
  });
});

describe("the screen and the words", () => {
  it("shows Nova's statement before the answer, and asks to slide the card, with the bet", () => {
    const s = pokerScreen(state(REAL, "vrai-reel", 2020, null));
    expect(s.big).toBe(statement({ variant: "vrai-reel", claim: 2020 }, REAL.title));
    expect(s.lines).toContain("Glissez la carte sur votre réponse");
    expect(s.lines).toContain(`Mise${NB}: 2${NB}jetons`);
    expect(s.verdict).toBeNull();
  });

  it("never shows the card's real year before the answer when Nova bluffs on the year", () => {
    for (const hint of [false, true]) {
      const st = state(REAL, "bluff-annee", 2016, null, hint);
      const s = pokerScreen(st);
      expect(texts(s).join(" ")).not.toContain("2020");
      expect(texts(s).join(" ")).toContain("2016");
      expect(pokerWords(st)).not.toContain("2020");
    }
  });

  it("adds the hint once asked, never the answer", () => {
    const s = pokerScreen(state(FUTURE, "bluff-futur", 2015, null, true));
    expect(s.lines).toContain(pokerHint(false));
    expect(texts(s).join(" ")).not.toContain("2041");
  });

  it("after the answer, gives the verdict, the clues, the gain and where the source is", () => {
    const won = pokerScreen(state(REAL, "bluff-annee", 2016, { right: true, bet: 2, gain: 2 }));
    expect(won.heading).toBe("Bien vu");
    expect(won.verdict).toBe("juste");
    expect(won.big).toContain("2020");
    expect(won.lines).toContain(`Mise gagnée${NB}: +2${NB}jetons`);
    expect(won.lines).toContain(`Source${NB}: dans la Salle Santé`);
    const lost = pokerScreen(state(FUTURE, "vrai-futur", 2041, { right: false, bet: 1, gain: 2, credit: true }));
    expect(lost.heading).toBe("Raté");
    expect(lost.verdict).toBe("faux");
    expect(lost.lines).toContain(`Mise perdue${NB}: −1${NB}jeton`);
    expect(lost.lines.join(" ")).toContain("La maison vous offre trois jetons.");
    expect(lost.lines.join(" ")).toContain("Pontevedra");
  });

  it("invites to deal when no hand is on the table", () => {
    const s = pokerScreen({ hand: null, card: null, bet: 1, hint: false });
    expect(s.big).toBe("Nouvelle main");
    expect(s.verdict).toBeNull();
    expect(pokerWords({ hand: null, card: null, bet: 1, hint: false })).toContain("Poker des Souvenirs");
  });

  it("shows a refusal with the server's message", () => {
    expect(pokerRefusedScreen("Misez de 1 à 2 jetons.")).toEqual({ title: "Poker des Souvenirs", heading: "Vrai, ou bluff" + NB + "?", big: REFUSED_BIG, lines: ["Misez de 1 à 2 jetons."], verdict: null });
  });

  it("speaks the statement, then the verdict and the gain", () => {
    expect(pokerWords(state(REAL, "vrai-reel", 2020, null))).toContain(statement({ variant: "vrai-reel", claim: 2020 }, REAL.title));
    const after = pokerWords(state(REAL, "bluff-imagine", 2033, { right: false, bet: 3, gain: -3 }));
    expect(after).toContain("Raté");
    expect(after).toContain("2020");
    expect(after).toContain(`3${NB}jetons`);
  });

  it("never puts a plain space before « : ! ? » in any text", () => {
    const all: string[] = [POKER_KEYS];
    const variants: [PokerCardInfo, PokerVariant, number][] = [
      [REAL, "vrai-reel", 2020],
      [REAL, "bluff-annee", 2016],
      [REAL, "bluff-imagine", 2033],
      [FUTURE, "vrai-futur", 2041],
      [FUTURE, "bluff-futur", 2015],
    ];
    for (const [card, variant, claim] of variants) {
      for (const revealed of [null, { right: true, bet: 2, gain: 2 }, { right: false, bet: 1, gain: 2, credit: true }]) {
        for (const hint of [false, true]) {
          const st = state(card, variant, claim, revealed, hint);
          all.push(...texts(pokerScreen(st)), pokerWords(st));
        }
      }
    }
    all.push(...texts(pokerScreen({ hand: null, card: null, bet: 1, hint: false })), pokerWords({ hand: null, card: null, bet: 1, hint: false }));
    all.push(...texts(pokerRefusedScreen("x")), ...texts(pokerIdleScreen()));
    for (const phase of ["aucune", "annonce", "revele"] as const) for (const c of pokerControls(phase, 1, 3, false)) all.push(c.label, c.short, c.detail ?? "");
    for (const text of all) expect(text, text).not.toMatch(/ [:!?;]/);
  });
});

describe("the table's idle screen", () => {
  it("names the game and its question, never a key or a click (a phone sees it, and plays in the side panel)", () => {
    const s = pokerIdleScreen();
    expect(s.title).toBe("Poker des Souvenirs");
    expect(s.verdict).toBeNull();
    const all = [s.heading, s.big, ...s.lines].join(" ");
    expect(all).toContain("bluff");
    expect(all).not.toMatch(/clique|appuyez|touche|sabot|N/i);
  });
});

describe("the card dragged", () => {

  it("never goes onto the shoe, the house's rack or the visitor's stack, and stays on the felt", () => {
    let at: { x: number; z: number } = { x: POKER_DEAL_SPOT.x, z: POKER_DEAL_SPOT.z };
    for (const goal of [POKER_SHOE, POKER_HOUSE, { x: POKER_STACK.x, z: POKER_STACK.z + 0.04 }, { x: 3, z: -2 }, { x: -3, z: 2 }]) {
      // The pointer walks there in small steps, as a mouse does.
      for (let k = 1; k <= 40; k += 1) {
        at = pokerCardMove(at, { x: at.x + (goal.x - at.x) * 0.2, z: at.z + (goal.z - at.z) * 0.2 });
        expect(pokerCardClear(at), JSON.stringify(at)).toBe(true);
        expect(insideFelt(at.x, at.z, 0.119)).toBe(true);
      }
    }
  });

  it("keeps clear of the three: their middles are inside their keep-out boxes", () => {
    for (const k of POKER_KEEP_OUT) expect(pokerCardClear(k)).toBe(false);
    expect(pokerCardClear(POKER_DEAL_SPOT)).toBe(true);
  });

  it("moves freely elsewhere on the felt, the zones included", () => {
    expect(pokerCardMove(POKER_DEAL_SPOT, { x: POKER_ZONES.bluff.x, z: POKER_ZONES.bluff.z })).toEqual({ x: POKER_ZONES.bluff.x, z: POKER_ZONES.bluff.z });
    expect(pokerCardMove(POKER_DEAL_SPOT, { x: -0.5, z: -0.1 })).toEqual({ x: -0.5, z: -0.1 });
  });
});

describe("the end of a drag", () => {
  it("is a drop only when the button is let go after a real move", () => {
    expect(pokerDragEnd("up", 40)).toBe("drop");
    expect(pokerDragEnd("up", CLICK_SLOP)).toBe("drop");
  });

  it("puts the piece back on a short click, a cancel, a lost capture, the canvas or the window left", () => {
    expect(pokerDragEnd("up", 0)).toBe("cancel");
    expect(pokerDragEnd("up", CLICK_SLOP - 1)).toBe("cancel");
    for (const how of ["cancel", "lost", "leave", "blur"] as const) expect(pokerDragEnd(how, 200)).toBe("cancel");
  });
});
