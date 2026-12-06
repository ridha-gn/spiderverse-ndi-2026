import { describe, expect, it } from "vitest";
import { PERIODS, type PeriodId } from "../../(app)/table/_lib/games/roulette";
import {
  RING,
  ROULETTE_CREDIT,
  ROULETTE_KEYS,
  ROULETTE_SIZES,
  ROULETTE_START_FOCUS,
  HOP_START,
  PERIOD_SHORT,
  SPIRAL_START,
  SPIN_SECONDS,
  angleOnRotor,
  chooseSlot,
  planSpin,
  pocketsOf,
  rouletteControlIntent,
  rouletteControls,
  rouletteKey,
  rouletteRefusedScreen,
  rouletteScreen,
  rouletteWords,
  slotAngle,
  spinPoseAt,
  spinSlot,
  wrapAngle,
  type RouletteCard,
  type RouletteSizes,
  type SpinPose,
} from "./casino-roulette";
import { playsOnTable } from "./casino-tables";

const TAU = Math.PI * 2;
const NB = " ";
/** The signed gap from b to a, in (-π, π]. */
const gap = (a: number, b: number) => {
  const d = wrapAngle(a - b);
  return d > Math.PI ? d - TAU : d;
};
const pose = (): SpinPose => ({ rotor: 0, ballAngle: 0, ballRadius: 0, ballHeight: 0 });
const periodAt = (slot: number) => {
  const s = RING[slot];
  return s.kind === "period" ? s.period : null;
};

describe("the roulette's ring", () => {
  it("has 38 slots, with « 0 » at slot 0 and « 00 » at slot 19", () => {
    expect(RING).toHaveLength(38);
    expect(RING[0]).toEqual({ kind: "house", label: "0" });
    expect(RING[19]).toEqual({ kind: "house", label: "00" });
    expect(RING.filter((s) => s.kind === "house")).toHaveLength(2);
  });
  it("gives every period 12 pockets, labelled with its short label", () => {
    const shorts: Record<PeriodId, string> = { "2006-2016": "06–16", "2017-2026": "17–26", "2027-2046": "27–46" };
    for (const p of PERIODS) {
      const pockets = pocketsOf(p.id);
      expect(pockets).toHaveLength(12);
      for (const slot of pockets) expect(RING[slot]).toEqual({ kind: "period", period: p.id, label: shorts[p.id] });
    }
    // Slot 1 starts the cycle, which skips « 00 » and goes on after it.
    expect([1, 2, 3, 4, 18, 20, 37].map(periodAt)).toEqual(["2006-2016", "2017-2026", "2027-2046", "2006-2016", "2027-2046", "2006-2016", "2027-2046"]);
  });
  it("never puts two pockets of a period side by side, round the whole wheel", () => {
    for (let slot = 0; slot < 38; slot++) {
      const here = periodAt(slot);
      const next = periodAt((slot + 1) % 38);
      if (here && next) expect(next).not.toBe(here);
    }
    // Across the house pockets too: the pockets on either side of « 00 » and of « 0 » (the wrap-around) differ.
    expect(periodAt(18)).not.toBe(periodAt(20));
    expect(periodAt(37)).not.toBe(periodAt(1));
  });
  it("spreads a period's pockets all round the wheel", () => {
    for (const p of PERIODS) {
      const pockets = pocketsOf(p.id);
      for (let i = 0; i < pockets.length; i++) {
        const next = pockets[(i + 1) % pockets.length];
        expect((next - pockets[i] + 38) % 38).toBeLessThanOrEqual(4);
      }
    }
  });
  it("places the slots at equal steps, slot 0 towards +z, in clockwise order seen from above", () => {
    const step = TAU / 38;
    expect(slotAngle(0)).toBeCloseTo((3 * Math.PI) / 2, 12); // angle about +y: (cos a, −sin a) = (0, 1), that is +z
    for (let slot = 0; slot < 38; slot++) {
      expect(slotAngle(slot)).toBeGreaterThanOrEqual(0);
      expect(slotAngle(slot)).toBeLessThan(TAU);
      expect(gap(slotAngle((slot + 1) % 38), slotAngle(slot))).toBeCloseTo(-step, 12);
    }
  });
  it("lands only in a pocket of the chosen period, for 200 seeds", () => {
    for (const p of PERIODS) {
      const pockets = pocketsOf(p.id);
      const seen = new Set<number>();
      for (let seed = 0; seed < 200; seed++) {
        const slot = chooseSlot(p.id, seed);
        expect(pockets).toContain(slot);
        seen.add(slot);
      }
      expect(seen.size).toBeGreaterThan(6); // and not always the same one
    }
  });
  it("gives each spin its own pocket of its period, always the same for the same spin", () => {
    for (const p of PERIODS) {
      const seen = new Set<number>();
      for (let i = 0; i < 60; i++) {
        const spin = { id: `0f3c9a2e-${i}-4b1d-9e77-${p.id}`, period: p.id };
        const slot = spinSlot(spin);
        expect(pocketsOf(p.id)).toContain(slot);
        expect(spinSlot({ ...spin })).toBe(slot);
        seen.add(slot);
      }
      expect(seen.size).toBeGreaterThan(6);
    }
  });
});

describe("the spin", () => {
  const custom: RouletteSizes = { track: 0.45, pockets: 0.27, cone: 0.33, rimY: 0.3, pocketY: 0.2 };

  it("is sized for an ordered wheel, frozen, and refuses sizes out of order", () => {
    expect(ROULETTE_SIZES.track).toBeGreaterThan(ROULETTE_SIZES.cone);
    expect(ROULETTE_SIZES.cone).toBeGreaterThan(ROULETTE_SIZES.pockets);
    expect(ROULETTE_SIZES.rimY).toBeGreaterThanOrEqual(ROULETTE_SIZES.pocketY);
    expect(Object.isFrozen(ROULETTE_SIZES)).toBe(true);
    expect(Object.isFrozen(PERIOD_SHORT)).toBe(true);
    expect(Object.isFrozen(RING)).toBe(true);
    expect(RING.every((slot) => Object.isFrozen(slot))).toBe(true);
    expect(() => planSpin(1, 1, { ...custom, rimY: 0.1 })).toThrow(/rimY/);
    expect(() => planSpin(1, 1, { ...custom, cone: 0.5 })).toThrow(/track > cone > pockets/);
    expect(() => planSpin(1, 1, { ...custom, pockets: 0.4 })).toThrow(/track > cone > pockets/);
  });
  it("refuses to land in a house pocket or off the ring", () => {
    for (const slot of [0, 19]) expect(() => planSpin(slot, 1)).toThrow(/house/);
    for (const slot of [-1, 38, 2.5]) expect(() => planSpin(slot, 1)).toThrow(/slot/);
  });
  it("moves the ball inwards without a kink, from the track down to the pocket", () => {
    // The radial speed, just before and just after each change of phase, by finite differences: no stop then jump.
    const dt = 1e-4;
    const radius = (plan: ReturnType<typeof planSpin>, t: number) => {
      const out = pose();
      spinPoseAt(plan, t, out);
      return out.ballRadius;
    };
    for (const sizes of [ROULETTE_SIZES, custom]) {
      for (let seed = 1; seed <= 10; seed++) {
        const plan = planSpin(4, seed, sizes);
        for (const at of [SPIRAL_START, HOP_START, SPIN_SECONDS]) {
          const before = (radius(plan, at) - radius(plan, at - dt)) / dt;
          const after = (radius(plan, at + dt) - radius(plan, at)) / dt;
          expect(Math.abs(after - before)).toBeLessThan(0.005);
        }
        // Inwards all along, and never stalled between the track and the pocket.
        let stalls = 0;
        let outwards = 0;
        for (let t = SPIRAL_START + 0.05; t < SPIN_SECONDS - 0.05; t += 0.005) {
          const v = (radius(plan, t + dt) - radius(plan, t)) / dt;
          if (v > 0) outwards++;
          if (v > -0.003) stalls++;
        }
        expect(outwards).toBe(0);
        expect(stalls).toBe(0);
      }
    }
  });
  it("lasts about 5 s", () => {
    expect(SPIN_SECONDS).toBeGreaterThanOrEqual(4.5);
    expect(SPIN_SECONDS).toBeLessThanOrEqual(5.5);
  });
  it("ends exactly in the pocket, at its radius and height, and says it has settled", () => {
    for (const sizes of [ROULETTE_SIZES, custom]) {
      for (let seed = 1; seed <= 40; seed++) {
        const slot = pocketsOf(PERIODS[seed % 3].id)[seed % 12];
        const plan = planSpin(slot, seed, sizes);
        const out = pose();
        expect(planSpin(slot, seed, sizes)).toEqual(plan); // the same seed, the same spin
        expect(spinPoseAt(plan, SPIN_SECONDS - 0.5, out)).toBe(false);
        expect(spinPoseAt(plan, SPIN_SECONDS, out)).toBe(true);
        expect(Math.abs(gap(out.ballAngle - out.rotor, slotAngle(slot)))).toBeLessThan(1e-3);
        expect(Math.abs(gap(angleOnRotor(out), slotAngle(slot)))).toBeLessThan(1e-3);
        expect(out.ballRadius).toBe(sizes.pockets);
        expect(out.ballHeight).toBe(sizes.pocketY);
      }
    }
  });
  it("then turns with the rotor, which keeps turning slowly", () => {
    const plan = planSpin(5, 7);
    const out = pose();
    spinPoseAt(plan, SPIN_SECONDS, out);
    const rotorAtEnd = out.rotor;
    expect(spinPoseAt(plan, SPIN_SECONDS + 3, out)).toBe(true);
    expect(out.rotor).toBeGreaterThan(rotorAtEnd + 0.3);
    expect(out.rotor).toBeLessThan(rotorAtEnd + 3);
    expect(Math.abs(gap(out.ballAngle - out.rotor, slotAngle(5)))).toBeLessThan(1e-3);
    expect(out.ballRadius).toBe(ROULETTE_SIZES.pockets);
  });
  it("starts the ball on the track, at the rim's height, turning against the rotor", () => {
    for (const sizes of [ROULETTE_SIZES, custom]) {
      const plan = planSpin(12, 3, sizes);
      const a = pose();
      const b = pose();
      expect(spinPoseAt(plan, 0, a)).toBe(false);
      expect(a.ballRadius).toBe(sizes.track);
      expect(a.ballHeight).toBe(sizes.rimY);
      spinPoseAt(plan, 0.05, b);
      expect(b.rotor - a.rotor).toBeGreaterThan(0); // the rotor one way…
      expect(b.ballAngle - a.ballAngle).toBeLessThan(0); // …the ball the other
    }
  });
  it("never reverses the ball against the rotor before it drops in", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = planSpin(pocketsOf(PERIODS[seed % 3].id)[seed % 12], seed);
      const out = pose();
      spinPoseAt(plan, 0, out);
      let before = angleOnRotor(out);
      let backwards = 0; // steps where the ball moves with the rotor's turn, or stops on it, before the end
      for (let t = 0.01; t <= SPIN_SECONDS + 1e-9; t += 0.01) {
        spinPoseAt(plan, t, out);
        const now = angleOnRotor(out);
        const step = gap(now, before);
        if (step > 0 || (t < SPIN_SECONDS - 1.2 && step === 0)) backwards++;
        before = now;
      }
      expect(backwards).toBe(0);
    }
  });
  it("never sinks below the pockets, stays between the pockets and the track, and spirals in over the last ~1.2 s", () => {
    for (const sizes of [ROULETTE_SIZES, custom]) {
      for (let seed = 1; seed <= 30; seed++) {
        const plan = planSpin(4, seed, sizes);
        const out = pose();
        let last = { x: 0, z: 0, y: 0 };
        let maxStep = 0;
        let hops = 0;
        let rising = false;
        let low = Infinity;
        let high = -Infinity;
        let inner = Infinity;
        let outer = -Infinity;
        let offTrackEarly = 0;
        for (let t = 0; t <= SPIN_SECONDS + 0.5; t += 0.005) {
          spinPoseAt(plan, t, out);
          low = Math.min(low, out.ballHeight);
          high = Math.max(high, out.ballHeight);
          inner = Math.min(inner, out.ballRadius);
          outer = Math.max(outer, out.ballRadius);
          if (t < SPIN_SECONDS - 1.3 && out.ballRadius !== sizes.track) offTrackEarly++;
          const here = { x: out.ballRadius * Math.cos(out.ballAngle), z: -out.ballRadius * Math.sin(out.ballAngle), y: out.ballHeight };
          if (t > 0) maxStep = Math.max(maxStep, Math.hypot(here.x - last.x, here.z - last.z, here.y - last.y));
          // Count the hops: each time the height starts rising again, after the ball left the rim.
          if (t > SPIN_SECONDS - 1.2) {
            const up = here.y > last.y + 1e-9;
            if (up && !rising) hops++;
            rising = up;
          }
          last = here;
        }
        expect(low).toBe(sizes.pocketY);
        expect(high).toBe(sizes.rimY);
        expect(inner).toBe(sizes.pockets);
        expect(outer).toBe(sizes.track);
        expect(offTrackEarly).toBe(0);
        expect(maxStep).toBeLessThan(0.08); // no jump: under 8 cm in 5 ms, about the ball's top speed
        expect(hops).toBeGreaterThanOrEqual(2);
        expect(hops).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe("the roulette's controls and keys", () => {
  it("lists the three zones and the launch, the chosen period pressed, all off while busy", () => {
    const free = rouletteControls("2017-2026", false);
    expect(free.map((c) => c.id)).toEqual(["p1", "p2", "p3", "lancer"]);
    expect(free.map((c) => c.label)).toEqual(["2006–2016", "2017–2026", "2027–2046", "Lancer la bille"]);
    expect(free.map((c) => c.short)).toEqual(["06–16", "17–26", "27–46", "Lancer la bille"]);
    expect(free.map((c) => c.detail)).toEqual(["Miser 2 jetons sur 2006–2016", "Miser 2 jetons sur 2017–2026", "Miser 2 jetons sur 2027–2046", null]);
    expect(free.map((c) => c.pressed)).toEqual([false, true, false, null]);
    expect(free.some((c) => c.disabled)).toBe(false);
    expect(rouletteControls("2017-2026", true).every((c) => c.disabled)).toBe(true);
    // No period chosen: no chips on the felt, nothing to launch yet.
    const none = rouletteControls(null, false);
    expect(none.map((c) => c.pressed)).toEqual([false, false, false, null]);
    expect(none.map((c) => c.disabled)).toEqual([false, false, false, true]);
    expect(ROULETTE_START_FOCUS).toBe("p1");
  });
  it("maps the keys", () => {
    expect(rouletteKey("Digit1")).toEqual({ type: "period", period: "2006-2016" });
    expect(rouletteKey("Digit2")).toEqual({ type: "period", period: "2017-2026" });
    expect(rouletteKey("Digit3")).toEqual({ type: "period", period: "2027-2046" });
    expect(rouletteKey("Numpad3")).toEqual({ type: "period", period: "2027-2046" });
    expect(rouletteKey("ArrowLeft")).toEqual({ type: "move", by: -1 });
    expect(rouletteKey("ArrowRight")).toEqual({ type: "move", by: 1 });
    for (const code of ["Space", "Enter", "NumpadEnter"]) expect(rouletteKey(code)).toEqual({ type: "activate" });
    expect(rouletteKey("KeyE")).toBeNull(); // E belongs to the visit: it leaves the table
    expect(rouletteKey("Digit4")).toBeNull();
  });
  it("turns a control into its intent", () => {
    expect(rouletteControlIntent("p1")).toEqual({ type: "period", period: "2006-2016" });
    expect(rouletteControlIntent("p2")).toEqual({ type: "period", period: "2017-2026" });
    expect(rouletteControlIntent("p3")).toEqual({ type: "period", period: "2027-2046" });
    expect(rouletteControlIntent("lancer")).toEqual({ type: "launch" });
  });
  it("is played on its table, as the dice are", () => {
    expect(playsOnTable("roulette")).toBe(true);
    expect(playsOnTable("des")).toBe(true);
  });
});

describe("the roulette's screen and words", () => {
  const card = (id: string, room: string, year: number, kind: "reel" | "futur", rarity: RouletteCard["rarity"], title: string, roomName: string): RouletteCard => ({
    id,
    room,
    year,
    kind,
    rarity,
    title,
    roomName,
  });
  const cards: RouletteCard[] = [
    card("a", "espace", 2008, "reel", "commune", "Premier atterrissage", "Salle Espace"),
    card("b", "sante", 2012, "reel", "commune", "Un vaccin", "Salle Santé"),
    card("c", "sante", 2014, "reel", "commune", "Un autre vaccin", "Salle Santé"),
    card("d", "espace", 2020, "reel", "rare", "Un télescope", "Salle Espace"),
    card("e", "numerique", 2040, "futur", "epique", "Une ville douce", "Salle Numérique"),
    card("f", "numerique", 2012, "futur", "epique", "Hors période", "Salle Numérique"), // imagined but dated 2012: in no period
  ];
  const rooms = ["espace", "sante", "planete", "numerique", "societe"];

  it("asks for a period before any is chosen", () => {
    const screen = rouletteScreen({ cards, rooms, owned: [], period: null, result: null });
    expect(screen.title).toBe("Roulette Souvenir");
    expect(screen.big).toBe("Choisissez une période");
    expect(rouletteWords({ cards, rooms, owned: [], period: null, result: null })).toBe(
      `Roulette Souvenir. Choisissez une période${NB}: 2006–2016, 2017–2026 ou 2027–2046 (souvenirs du futur imaginés). La bille coûte 2 jetons.`,
    );
  });
  it("shows the chosen period's odds and the cost", () => {
    const screen = rouletteScreen({ cards, rooms, owned: ["a"], period: "2006-2016", result: null });
    expect(screen.heading).toBe("2006–2016 · Faits réels, sourcés");
    expect(screen.fictional).toBe(false);
    expect(screen.big).toBe("3 cartes");
    expect(screen.lines).toEqual([
      `1 chance sur 3 chacune (33${NB}%)`,
      `Nouvelle carte pour vous${NB}: 67${NB}%`,
      `Espace 33${NB}% · Santé 67${NB}%`,
      `Mise${NB}: 2 jetons`,
    ]);
    const words = rouletteWords({ cards, rooms, owned: ["a"], period: "2006-2016", result: null });
    expect(words).toContain("2006–2016");
    expect(words).toContain("3 cartes");
    expect(words).toContain(`67${NB}%`);
    expect(words).toContain("2 jetons");
  });
  it("marks the imagined period as fiction", () => {
    const screen = rouletteScreen({ cards, rooms, owned: [], period: "2027-2046", result: null });
    expect(screen.fictional).toBe(true);
    expect(screen.heading).toBe("2027–2046 · Souvenirs du futur — scénarios fictifs");
    expect(screen.big).toBe("1 carte");
  });
  it("shows the card the ball landed on: title, year, rarity, new or not, room", () => {
    const fresh = { period: "2017-2026" as const, card: "d", won: { card: "d", isNew: true, legendary: false, points: 0 } };
    const screen = rouletteScreen({ cards, rooms, owned: ["d"], period: "2017-2026", result: fresh });
    expect(screen.big).toBe("Un télescope");
    expect(screen.heading).toBe("2017–2026 · Faits réels, sourcés");
    expect(screen.lines).toEqual(["2020 · Salle Espace", "Rare", `Nouvelle carte${NB}!`]);
    expect(rouletteWords({ cards, rooms, owned: ["d"], period: "2017-2026", result: fresh })).toBe(
      `La bille s’arrête sur «${NB}Un télescope${NB}». 2020, Salle Espace, carte rare. «${NB}Un télescope${NB}» rejoint votre collection.`,
    );
    const again = { period: "2027-2046" as const, card: "e", won: { card: "e", isNew: false, legendary: false, points: 3 } };
    const twice = rouletteScreen({ cards, rooms, owned: ["e"], period: "2027-2046", result: again });
    expect(twice.fictional).toBe(true);
    expect(twice.lines).toEqual(["2040 · Salle Numérique", "Épique · Souvenir du futur — imaginé", `Doublon${NB}: +3 points de collection`]);
    expect(rouletteWords({ cards, rooms, owned: ["e"], period: "2027-2046", result: again })).toContain(`ce doublon vous rapporte 3 points de collection`);
    // Another period chosen since: its odds, not the old result.
    expect(rouletteScreen({ cards, rooms, owned: ["d"], period: "2006-2016", result: fresh }).big).toBe("3 cartes");
  });
  it("writes French with non-breaking spaces before : ; ! ? and inside « »", () => {
    const results = [
      null,
      { period: "2017-2026" as const, card: "d", won: { card: "d", isNew: true, legendary: false, points: 0 } },
      { period: "2017-2026" as const, card: "d", won: { card: "d", isNew: false, legendary: false, points: 2 } },
      { period: "2027-2046" as const, card: "e", won: { card: "e", isNew: false, legendary: true, points: 0 } },
    ];
    const texts: string[] = [ROULETTE_KEYS];
    for (const result of results) {
      for (const period of [null, ...PERIODS.map((p) => p.id)]) {
        const input = { cards, rooms, owned: ["a"], period, result };
        const screen = rouletteScreen(input);
        texts.push(rouletteWords(input), screen.title, screen.heading, screen.big, ...screen.lines);
      }
    }
    for (const text of texts) {
      expect(text).not.toMatch(/ [:;!?%»]/);
      expect(text).not.toMatch(/« /);
    }
    expect(ROULETTE_KEYS).toContain(`1 / 2 / 3${NB}: période`);
    expect(ROULETTE_KEYS).toContain(`Entrée / Espace${NB}: jouer`);
  });
});

describe("the roulette's refused spin", () => {
  it("shows on the screen: the title, the period, « Mise refusée » and the server's message", () => {
    const message = "La roulette coûte 2 jetons et vous en laisse au moins un : il vous en faut 3.";
    expect(rouletteRefusedScreen("2027-2046", message)).toEqual({
      title: "Roulette Souvenir",
      heading: "2027–2046 · Souvenirs du futur — scénarios fictifs",
      fictional: false,
      big: "Mise refusée",
      lines: [message],
    });
    expect(rouletteRefusedScreen(null, message).heading).toBe("Faits réels ou souvenirs du futur");
  });
});

describe("the roulette's credit", () => {
  it("names the wheel's model, its author and its licence, as CREDITS.md does", () => {
    expect(ROULETTE_CREDIT).toBe(`Roue${NB}: «${NB}Roulette Wheel${NB}», sipulitrader, CC BY 4.0`);
  });
});
