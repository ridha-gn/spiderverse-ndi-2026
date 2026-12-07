import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";

// The table's canvases need a document, which the tests do not have: textures and screens are stubbed with empty
// three.js objects (the pure parts of casino-screens.ts are kept).
vi.mock("./casino-screens", async (original) => ({
  ...(await original<typeof import("./casino-screens")>()),
  chipTexture: () => new THREE.Texture(),
  pokerCardBackTexture: () => new THREE.Texture(),
  pokerCardTexture: vi.fn(() => new THREE.Texture()),
  pokerChipEdgeTexture: () => new THREE.Texture(),
  pokerFeltTexture: () => new THREE.Texture(),
  pokerRailTexture: () => new THREE.Texture(),
  pokerScreenTexture: vi.fn(() => new THREE.Texture()),
  pokerWoodTexture: () => new THREE.Texture(),
}));
vi.mock("./casino-materials", async (original) => {
  const plain = () => new THREE.MeshStandardMaterial();
  return {
    ...(await original<typeof import("./casino-materials")>()),
    casinoMaterials: () => ({ carpet: plain(), fabric: plain(), walnut: plain(), baize: plain(), brass: plain(), leather: plain(), wainscot: plain() }),
  };
});

import { POKER_HOLD, POKER_TIMES, buildPokerTable, ellipseTube } from "./casino-poker-table";
import { pokerCardTexture, pokerScreenTexture } from "./casino-screens";
import { FELT, POKER_BET_SPOT, POKER_DEAL_SPOT, POKER_TABLE, POKER_ZONES, pokerChipSpot, pokerFootprint, pokerIdleScreen, zoneAt, type PokerCardFace } from "../_lib/casino-poker";
import { CASINO_SIZE, casinoLayout } from "../_lib/casino-layout";

const FACE: PokerCardFace = { title: "Premier vaccin à ARN messager autorisé", roomName: "Salle Santé", rarity: "Rare", year: null, kind: null };
const SHOWN: PokerCardFace = { ...FACE, year: 2020, kind: "reel" };
const AT = { x: 2, z: -3 };

function build(options: { reduced?: boolean; turn?: number } = {}) {
  const parent = new THREE.Group();
  const onLanded = vi.fn();
  const table = buildPokerTable(parent, AT, options.turn ?? 0, { reduced: options.reduced ?? false, highQuality: true });
  table.onLanded = onLanded;
  const frame = parent.children[0];
  const proxy = (control: string) => table.interactables.find((o) => (o.userData.target as { control: string }).control === control)!;
  const card = proxy("carte");
  const chips = proxy("jetons");
  // The movable chips: groups of a chip's body and face, the three of the bet first, then the three a win brings.
  const movable = frame.children.filter(
    (c): c is THREE.Group => c instanceof THREE.Group && c.children[0] instanceof THREE.Mesh && (c.children[0] as THREE.Mesh).geometry instanceof THREE.CylinderGeometry,
  );
  const flip = card.parent!.children.find((c) => c instanceof THREE.Group)!;
  return { parent, frame, table, onLanded, card, chips, bets: movable.slice(0, 3), gains: movable.slice(3, 6), flip };
}

/** A point of the table's frame on the felt, in the world (the table at AT, turned by `turn`). */
function world(frame: THREE.Object3D, x: number, z: number): THREE.Vector3 {
  frame.updateWorldMatrix(true, false);
  return frame.localToWorld(new THREE.Vector3(x, POKER_TABLE.top, z));
}
/** An object's place in the table's frame. */
function local(frame: THREE.Object3D, o: THREE.Object3D): THREE.Vector3 {
  frame.updateWorldMatrix(true, true);
  return frame.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
}
const run = (table: ReturnType<typeof build>["table"], seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) table.tick(1 / 60);
};

describe("the rail", () => {
  it("faces outwards everywhere", () => {
    const g = ellipseTube(1.075, 0.6, 0.075, 0.055, 12, 48, 12);
    const position = g.getAttribute("position");
    const normal = g.getAttribute("normal");
    const index = g.getIndex()!;
    const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(position, index.getX(t));
      b.fromBufferAttribute(position, index.getX(t + 1));
      c.fromBufferAttribute(position, index.getX(t + 2));
      n.fromBufferAttribute(normal, index.getX(t));
      const face = b.clone().sub(a).cross(c.clone().sub(a));
      if (face.lengthSq() < 1e-14) continue;
      expect(face.dot(n)).toBeGreaterThan(0);
    }
  });

  it("measures 2.3 × 1.35 m over its rail", () => {
    const g = ellipseTube(1.075, 0.6, 0.075, 0.055, 12);
    g.computeBoundingBox();
    const box = g.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(2 * POKER_TABLE.rx, 2);
    expect(box.max.z - box.min.z).toBeCloseTo(2 * POKER_TABLE.rz, 2);
  });
});

describe("the poker table in the room", () => {
  it("stands inside the casino layout's footprint, turned to the middle of the room", () => {
    const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
    expect(L.footprints.find((f) => f.id === "poker")!.box).toEqual(pokerFootprint(L.poker, L.pokerTurn));
    // Its +z, the visitor's side, points to the middle of the room.
    const toMiddle = Math.atan2(0 - L.poker.x, -0.32 * CASINO_SIZE.d - L.poker.z);
    expect(L.pokerTurn).toBeCloseTo(toMiddle, 6);
  });
});

describe("the poker table", () => {
  it("has a target for the shoe, the stack, the two zones, the card and the chips, all of the poker", () => {
    const { table } = build();
    const targets = table.interactables.map((o) => o.userData.target as { kind: string; game: string; control: string });
    expect(targets.map((t) => t.control).sort()).toEqual(["bluff", "carte", "crois", "donner", "jetons", "mise"]);
    for (const t of targets) expect(t).toMatchObject({ kind: "casino-control", game: "poker" });
    const pieces = table.interactables.filter((o) => o.userData.piece).map((o) => [(o.userData.target as { control: string }).control, o.userData.piece]);
    expect(pieces.sort()).toEqual([
      ["carte", "card"],
      ["jetons", "chips"],
    ]);
  });

  it("keeps the card in the shoe, its target off the table, until a hand is dealt; then slides it to the felt's middle in 0.5 s", () => {
    const { table, frame, card } = build();
    expect(card.getWorldPosition(new THREE.Vector3()).y).toBeLessThan(-10);
    expect(table.grab("card", world(frame, 0, 0))).toBe(false);
    table.command({ type: "deal", face: FACE });
    expect(pokerCardTexture).toHaveBeenCalledWith(FACE, 1);
    run(table, 0.25);
    const half = local(frame, card);
    expect(Math.hypot(half.x - POKER_DEAL_SPOT.x, half.z - POKER_DEAL_SPOT.z)).toBeGreaterThan(0.05);
    run(table, POKER_TIMES.deal);
    const there = local(frame, card);
    expect(there.x).toBeCloseTo(POKER_DEAL_SPOT.x, 4);
    expect(there.z).toBeCloseTo(POKER_DEAL_SPOT.z, 4);
  });

  it("lifts the card held and tilts its face to the visitor, keeps it inside the oval, and says which zone it was dropped on", () => {
    const { table, frame, card, flip } = build({ turn: 0.7 });
    table.command({ type: "deal", face: FACE });
    table.stop();
    expect(table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z))).toBe(true);
    expect(table.held()).toBe("card");
    run(table, 0.3);
    expect(local(frame, card).y).toBeCloseTo(POKER_TABLE.top + 0.003 + 0.002 + POKER_HOLD.cardLift, 2);
    expect(card.parent!.rotation.x).toBeCloseTo(POKER_HOLD.cardTilt, 5);
    // Far off the table: it stays on the felt.
    table.dragTo(world(frame, 5, 4));
    const p = local(frame, card);
    expect((p.x / FELT.rx) ** 2 + (p.z / FELT.rz) ** 2).toBeLessThan(1);
    // Onto « Je détecte un bluff »: it comes to rest on the zone's middle, flat, face up.
    table.dragTo(world(frame, POKER_ZONES.bluff.x + 0.05, POKER_ZONES.bluff.z - 0.03));
    expect(table.release()).toEqual({ piece: "card", zone: "bluff" });
    expect(table.held()).toBeNull();
    run(table, 0.3);
    const rest = local(frame, card);
    expect(rest.x).toBeCloseTo(POKER_ZONES.bluff.x, 4);
    expect(rest.z).toBeCloseTo(POKER_ZONES.bluff.z, 4);
    expect(card.parent!.rotation.x).toBe(0);
    expect(flip.rotation.z).toBe(0);
    expect(table.release()).toBeNull();
  });

  it("leaves the card where it was dropped off the zones, and says no zone", () => {
    const { table, frame, card } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z));
    table.dragTo(world(frame, -0.5, -0.1));
    expect(table.release()).toEqual({ piece: "card", zone: null });
    run(table, 0.3);
    const p = local(frame, card);
    expect(p.x).toBeCloseTo(-0.5, 4);
    expect(p.z).toBeCloseTo(-0.1, 4);
  });

  it("stacks the chips dropped on a zone in its corner, and sends them back in front of the visitor off the zones", () => {
    const { table, frame, chips, bets } = build();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "bet", bet: 2 });
    table.stop();
    expect(local(frame, bets[1]).x).toBeCloseTo(POKER_BET_SPOT.x, 1);
    expect(table.grab("chips", world(frame, POKER_BET_SPOT.x, POKER_BET_SPOT.z))).toBe(true);
    table.dragTo(world(frame, POKER_ZONES.crois.x, POKER_ZONES.crois.z));
    expect(table.release()).toEqual({ piece: "chips", zone: "crois" });
    run(table, 0.3);
    const spot = pokerChipSpot("crois");
    for (const chip of bets.slice(0, 2)) {
      const p = local(frame, chip);
      expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeLessThan(0.01);
    }
    expect(Math.hypot(local(frame, chips).x - spot.x, local(frame, chips).z - spot.z)).toBeLessThan(1e-6);
    // The third chip stays on the stack.
    expect(Math.hypot(local(frame, bets[2]).x - spot.x, local(frame, bets[2]).z - spot.z)).toBeGreaterThan(0.3);
    table.grab("chips", world(frame, spot.x, spot.z));
    table.dragTo(world(frame, -0.6, -0.2));
    expect(table.release()).toEqual({ piece: "chips", zone: null });
    run(table, 0.3);
    expect(local(frame, bets[0]).x).toBeCloseTo(POKER_BET_SPOT.x, 2);
    expect(local(frame, bets[0]).z).toBeCloseTo(POKER_BET_SPOT.z, 2);
  });

  it("turns the card over, then pays, then tells the page once; nothing moves after the answer", () => {
    const { table, frame, flip, onLanded, bets, gains } = build();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "bet", bet: 2 });
    run(table, 1);
    vi.mocked(pokerCardTexture).mockClear();
    table.command({ type: "answer", call: "crois", face: SHOWN, right: true, gain: 2 });
    expect(pokerCardTexture).toHaveBeenCalledWith(SHOWN, 1);
    expect(table.landed()).toBe(false);
    expect(table.grab("card", world(frame, 0, 0))).toBe(false);
    run(table, POKER_TIMES.toZone + POKER_TIMES.flip / 2);
    expect(flip.rotation.z).toBeGreaterThan(0.3);
    expect(flip.rotation.z).toBeLessThan(Math.PI - 0.3);
    expect(onLanded).not.toHaveBeenCalled();
    run(table, 1.2);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    expect(flip.rotation.z).toBeCloseTo(Math.PI, 6);
    // Won: the two chips back on the stack, two more from the house.
    for (const chip of bets) expect(chip.visible).toBe(true);
    expect(gains.filter((g) => g.visible)).toHaveLength(2);
    expect(table.grab("card", world(frame, POKER_ZONES.crois.x, POKER_ZONES.crois.z))).toBe(false);
    expect(table.grab("chips", world(frame, 0, 0))).toBe(false);
    run(table, 1);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("sends the chips lost to the house", () => {
    const { table, bets, gains, onLanded } = build();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "bet", bet: 3 });
    run(table, 1);
    table.command({ type: "answer", call: "bluff", face: SHOWN, right: false, gain: -3 });
    run(table, 2);
    expect(onLanded).toHaveBeenCalledTimes(1);
    for (const chip of bets) expect(chip.visible).toBe(false);
    for (const chip of gains) expect(chip.visible).toBe(false);
    // The next hand: the bet comes from the stack again.
    table.command({ type: "deal", face: FACE });
    for (const chip of bets) expect(chip.visible).toBe(true);
  });

  it("lands at once under reduced motion, inside the command", () => {
    const { table, flip, onLanded } = build({ reduced: true });
    table.command({ type: "deal", face: FACE });
    table.command({ type: "answer", call: "bluff", face: SHOWN, right: true, gain: 1 });
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    expect(flip.rotation.z).toBeCloseTo(Math.PI, 6);
  });

  it("stop() ends an answer and tells the page once; a second stop() tells nothing", () => {
    const { table, onLanded } = build();
    table.stop();
    expect(onLanded).not.toHaveBeenCalled();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "answer", call: "crois", face: SHOWN, right: false, gain: -1 });
    run(table, 0.2);
    table.stop();
    table.stop();
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("ignores a deal, a bet, a second answer or a rest mid-answer, but hears the screen and set", () => {
    const { table, onLanded, bets } = build();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "answer", call: "crois", face: SHOWN, right: true, gain: 1 });
    vi.mocked(pokerCardTexture).mockClear();
    table.command({ type: "deal", face: { ...FACE, title: "Autre" } });
    table.command({ type: "answer", call: "bluff", face: SHOWN, right: false, gain: -1 });
    table.command({ type: "rest", face: null, bet: 1, call: null });
    table.command({ type: "bet", bet: 3 });
    expect(pokerCardTexture).not.toHaveBeenCalled();
    expect(bets[2].visible).toBe(true);
    vi.mocked(pokerScreenTexture).mockClear();
    table.command({ type: "screen", screen: { title: "Poker des Souvenirs", heading: "x", big: "y", lines: [], verdict: "juste" } });
    expect(pokerScreenTexture).toHaveBeenCalledTimes(1);
    table.command({ type: "set", busy: true, focus: "crois" });
    run(table, 2);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("lets nothing be taken while the page is busy, and drops the piece held when it becomes busy", () => {
    const { table, frame } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.command({ type: "set", busy: true, focus: null });
    expect(table.grab("card", world(frame, 0, 0))).toBe(false);
    table.command({ type: "set", busy: false, focus: null });
    expect(table.grab("card", world(frame, 0, 0))).toBe(true);
    table.command({ type: "set", busy: true, focus: null });
    expect(table.held()).toBeNull();
    expect(table.release()).toBeNull();
  });

  it("rests a revealed card turned over on the zone answered, and no card in the shoe", () => {
    const { table, frame, card, flip } = build();
    table.command({ type: "rest", face: SHOWN, bet: 1, call: "bluff" });
    const p = local(frame, card);
    expect(p.x).toBeCloseTo(POKER_ZONES.bluff.x, 4);
    expect(p.z).toBeCloseTo(POKER_ZONES.bluff.z, 4);
    expect(flip.rotation.z).toBeCloseTo(Math.PI, 6);
    table.command({ type: "rest", face: null, bet: 1, call: null });
    expect(card.getWorldPosition(new THREE.Vector3()).y).toBeLessThan(-10);
    table.command({ type: "rest", face: FACE, bet: 2, call: null });
    expect(local(frame, card).x).toBeCloseTo(POKER_DEAL_SPOT.x, 4);
    expect(flip.rotation.z).toBe(0);
  });

  it("gives the felt's plane in world space, wherever the room stands", () => {
    const { table, parent, frame } = build({ turn: 1.1 });
    parent.position.set(4, 0.5, -7);
    parent.updateMatrixWorld(true);
    const plane = table.feltPlane();
    expect(plane.distanceToPoint(world(frame, 0.3, -0.2))).toBeCloseTo(0, 6);
    expect(plane.normal.y).toBeCloseTo(1, 6);
    expect(table.feltPlane()).toBe(plane);
  });
  it("is built showing the idle screen, which names no key and no click", () => {
    vi.mocked(pokerScreenTexture).mockClear();
    build();
    expect(pokerScreenTexture).toHaveBeenCalledWith(pokerIdleScreen(), expect.any(String));
  });

  it("puts a drag cancelled over a zone back where the card was taken, and says nothing", () => {
    const { table, frame, card } = build({ turn: 0.4 });
    table.command({ type: "deal", face: FACE });
    table.stop();
    expect(table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z))).toBe(true);
    run(table, 0.3);
    table.dragTo(world(frame, POKER_ZONES.crois.x, POKER_ZONES.crois.z));
    expect(table.cancel()).toBe(true);
    expect(table.held()).toBeNull();
    expect(table.cancel()).toBe(false);
    expect(table.release()).toBeNull();
    run(table, 0.3);
    const p = local(frame, card);
    expect(p.x).toBeCloseTo(POKER_DEAL_SPOT.x, 4);
    expect(p.z).toBeCloseTo(POKER_DEAL_SPOT.z, 4);
    expect(card.parent!.rotation.x).toBe(0);
    expect(card.parent!.scale.x).toBe(1);
    // It can be taken again.
    expect(table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z))).toBe(true);
  });

  it("puts the chips back on their spot when their drag is cancelled", () => {
    const { table, frame, bets } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.grab("chips", world(frame, POKER_BET_SPOT.x, POKER_BET_SPOT.z));
    table.dragTo(world(frame, POKER_ZONES.bluff.x, POKER_ZONES.bluff.z));
    expect(table.cancel()).toBe(true);
    run(table, 0.3);
    expect(local(frame, bets[0]).x).toBeCloseTo(POKER_BET_SPOT.x, 2);
    expect(local(frame, bets[0]).z).toBeCloseTo(POKER_BET_SPOT.z, 2);
  });

  it("lays the card held flat and its own size when the page goes busy (an answer sent while it is held)", () => {
    const { table, frame, card } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z));
    run(table, 0.3);
    table.dragTo(world(frame, -0.5, -0.1));
    expect(card.parent!.scale.x).toBeGreaterThan(2);
    table.command({ type: "set", busy: true, focus: null });
    expect(card.parent!.rotation.x).toBe(0);
    expect(card.parent!.scale.x).toBe(1);
    expect(local(frame, card).y).toBeCloseTo(POKER_TABLE.top + 0.005, 3);
  });

  it("applies a bet chosen while the chips are held once they are put down", () => {
    const { table, frame, bets } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.grab("chips", world(frame, POKER_BET_SPOT.x, POKER_BET_SPOT.z));
    table.command({ type: "bet", bet: 3 });
    table.dragTo(world(frame, -0.5, -0.1));
    table.release();
    run(table, 0.6);
    for (const chip of bets) {
      const p = local(frame, chip);
      expect(Math.hypot(p.x - POKER_BET_SPOT.x, p.z - POKER_BET_SPOT.z)).toBeLessThan(0.01);
    }
  });

  it("never lets the card onto the shoe, the house's rack or the visitor's stack", () => {
    const { table, frame, card } = build();
    table.command({ type: "deal", face: FACE });
    table.stop();
    table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z));
    for (const goal of [{ x: 0.56, z: -0.3 }, { x: -0.56, z: -0.3 }, { x: 0.74, z: 0.2 }]) {
      for (let k = 0; k < 30; k += 1) table.dragTo(world(frame, goal.x, goal.z));
      const p = local(frame, card);
      expect(Math.hypot(p.x - goal.x, p.z - goal.z)).toBeGreaterThan(0.1);
    }
  });

  it("slides the bet chips onto the zone answered", () => {
    const { table, frame, bets } = build();
    table.command({ type: "deal", face: FACE });
    table.command({ type: "bet", bet: 2 });
    table.stop();
    table.command({ type: "answer", call: "bluff", face: SHOWN, right: false, gain: 0 });
    run(table, POKER_TIMES.toZone + 0.05);
    const spot = pokerChipSpot("bluff");
    for (const chip of bets.slice(0, 2)) {
      const p = local(frame, chip);
      expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeLessThan(0.01);
    }
  });

  it("is taken, not answered, wherever the card lying over a zone is pressed", () => {
    const { table, frame, card } = build({ turn: 0.6 });
    table.command({ type: "deal", face: FACE });
    table.stop();
    // The card's middle off the zones, its left part over « Je te crois ».
    table.grab("card", world(frame, POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z));
    table.dragTo(world(frame, -0.04, 0.2));
    table.release();
    run(table, 0.3);
    expect(zoneAt(-0.04, 0.2)).toBeNull();
    // From the visitor's eyes, above the near rail, onto the part over the zone.
    const eye = frame.localToWorld(new THREE.Vector3(0, 1.6, 1.4));
    const onZone = world(frame, -0.115, 0.22);
    expect(zoneAt(-0.115, 0.22)).toBe("crois");
    frame.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(eye, onZone.clone().sub(eye).normalize());
    const first = ray.intersectObjects(table.interactables, false)[0];
    expect(first.object).toBe(card);
    // ... and where it lies over the bet chips (on their spot), the card is taken, not the chips under it (seen from the
    // play view's camera, about 42° above the felt).
    const playEye = frame.localToWorld(new THREE.Vector3(0, 2.81, 2.43));
    const overChips = world(frame, -0.02, 0.22);
    const down = new THREE.Raycaster(playEye, overChips.clone().sub(playEye).normalize());
    expect(down.intersectObjects(table.interactables, false)[0].object).toBe(card);
  });
});
