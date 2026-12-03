// « Casino des Souvenirs — 2046 » in the 3D visit: the room of « La Table du Temps » behind its door on the
// balcony (docs/CASINO_CHALLENGE_SPEC.md, docs/MUSEUM_SPEC.md §14.3). Neon circuits on the ceiling, violet,
// cyan and gold spotlights on a glossy dark floor, the casino's sign on the far wall, and on a central stage
// the « Roue des Connaissances »: one sector per room of the museum. Beside it floats the card dealt, and
// Nova, the AI croupier, stands as a hologram. Pressing E on the wheel or on Nova brings the camera close and
// the page opens its panel (CasinoPanel.tsx); the page then tells the room what to show (`show`): where the
// wheel stops (always the room of the card the croupier dealt) and the card, turned over once the bet is placed.

import * as THREE from "three";
import { copies } from "./kit";
import type { QuestSubject } from "./quest-world";
import { casinoCardTexture, casinoSignTexture, glowTexture, labelTexture, wheelTexture } from "./textures";
import type { Target } from "./world";
import { CASINO_OBJECTS, WHEEL, sectorOf, spinDuration, spinEase, spinTarget, stopAngle, type CasinoObject, type CasinoView } from "../_lib/casino";

export type CasinoRoom = {
  interactables: THREE.Object3D[];
  /** Where the camera goes: `casino:roue` (the wheel and the card beside it) and `casino:nova`. */
  subjects: QuestSubject[];
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  /** What the page says the room shows: the wheel's stop and the card dealt. */
  show(view: CasinoView): void;
  tick(time: number, dt: number): void;
};

const NB = " ";

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function proxy(parent: THREE.Object3D, size: [number, number, number], at: [number, number, number], target: Target) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(...at);
  m.userData.target = target;
  parent.add(m);
  return m;
}

const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: opacity === 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending });

/** The floor and the walls the room builder (gallery-rooms.ts) puts around the casino. */
export const casinoShell = (highQuality: boolean) => ({
  walls: std(0x1a1030, 0.7, 0.1),
  floor: std(0x0b0912, 0.25, 0.6),
  ceiling: std(0x07060d, 1),
  ambient: [0x7a6aa8, 0x07050c, highQuality ? 0.3 : 0.55] as [number, number, number],
});

/** The objects of the casino, for a room `w` wide, `d` deep and `high` high, entered from z = 0. */
export function buildCasinoRoom(group: THREE.Group, w: number, d: number, high: number, reducedMotion: boolean, highQuality: boolean): CasinoRoom {
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];
  const target = (id: CasinoObject): Target => ({ kind: "casino", id, ...CASINO_OBJECTS[id] });
  const subject = (id: CasinoObject, centre: [number, number, number], distance: number, facing: number, elevation: number, reach: number) =>
    subjects.push({
      id: `casino:${id}`,
      centre: new THREE.Vector3(...centre),
      distance,
      elevation,
      facing,
      range: { min: distance * 0.7, max: distance * 1.4, low: -0.15, high: 0.7, reach },
    });

  // ---- The ceiling's neon circuits and the strips along the walls --------------------------------------
  const circuit: number[] = [];
  const gold: number[] = [];
  for (let i = 0; i < 26; i += 1) {
    // A trace: straight, then a 45° bend, then straight again, like on a circuit board.
    let x = (rand(i) - 0.5) * (w - 0.6);
    let z = -0.6 - rand(i + 40) * (d - 1.2);
    const out = i % 5 === 0 ? gold : circuit;
    const along = rand(i + 80) < 0.5;
    const len = 0.6 + rand(i + 120) * 1.6;
    const sign = rand(i + 160) < 0.5 ? -1 : 1;
    const points: [number, number][] = [[x, z]];
    if (along) x += sign * len;
    else z += sign * len;
    points.push([x, z]);
    x += 0.4 * sign;
    z += 0.4 * (along ? 1 : sign);
    points.push([x, z]);
    if (along) x += sign * len * 0.6;
    else z += sign * len * 0.6;
    points.push([x, z]);
    for (let k = 0; k < points.length - 1; k += 1) {
      const clampX = (v: number) => Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, v));
      const clampZ = (v: number) => Math.max(-d + 0.2, Math.min(-0.3, v));
      out.push(clampX(points[k][0]), high - 0.02, clampZ(points[k][1]), clampX(points[k + 1][0]), high - 0.02, clampZ(points[k + 1][1]));
    }
  }
  const lines = (positions: number[], color: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const segments = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, toneMapped: false }));
    group.add(segments);
    return segments;
  };
  const traces = lines(circuit, 0x8b5cf6);
  lines(gold, 0xf5d27a);
  // Pads at the ends of some traces.
  copies(group, new THREE.CircleGeometry(0.04, 10), glow(0x22d3ee), 22, (i, o) => {
    o.position.set(circuit[i * 6] ?? 0, high - 0.025, circuit[i * 6 + 2] ?? -2);
    o.rotation.x = Math.PI / 2;
  });
  const strip = glow(0x22d3ee);
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, d - 0.6), strip);
    band.position.set(side * (w / 2 - 0.02), 2.95, -d / 2);
    group.add(band);
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, d - 0.6), glow(0x8b5cf6));
    low.position.set(side * (w / 2 - 0.02), 0.12, -d / 2);
    group.add(low);
  }

  // ---- The sign on the far wall --------------------------------------------------------------------------
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: casinoSignTexture("LE CASINO DES SOUVENIRS — 2046", "Jouez, découvrez et explorez les souvenirs de demain.", `Jetons virtuels${NB}: aucun argent réel.`),
      transparent: true,
      toneMapped: false,
    }),
  );
  // High on the far wall, above the wheel as seen from the door.
  sign.position.set(0.4, high - 0.8, -d + 0.03);
  group.add(sign);

  // ---- The stage and the « Roue des Connaissances » ------------------------------------------------------
  const stage = { x: 0, z: -5.6, r: 1.35 };
  mesh(group, new THREE.CylinderGeometry(stage.r, stage.r + 0.08, 0.22, 64), std(0x15101f, 0.3, 0.5), stage.x, 0.11, stage.z);
  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(stage.r + 0.02, 0.018, 8, 96), glow(0xf5d27a));
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.set(stage.x, 0.22, stage.z);
  group.add(stageRing);

  const hub = new THREE.Vector3(0, 1.75, stage.z - 0.15);
  const R = 1.1;
  const frame = std(0x2a1f10, 0.35, 0.8);
  const brass = std(0xd9a93a, 0.3, 0.9);
  mesh(group, new THREE.BoxGeometry(0.22, hub.y - 0.22, 0.22), frame, hub.x, (hub.y + 0.22) / 2, hub.z - 0.12);
  mesh(group, new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.12, 72), frame, hub.x, hub.y, hub.z - 0.08).rotation.x = Math.PI / 2;
  const rim = mesh(group, new THREE.TorusGeometry(R + 0.06, 0.05, 12, 96), brass, hub.x, hub.y, hub.z);
  rim.castShadow = false;
  const wheel = new THREE.Mesh(
    new THREE.CircleGeometry(R, 96),
    new THREE.MeshStandardMaterial({ map: wheelTexture(WHEEL), roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.35 }),
  );
  wheel.material.emissiveMap = wheel.material.map;
  wheel.position.copy(hub).setZ(hub.z + 0.005);
  group.add(wheel);
  // The pointer at the top: a gold tooth pointing down at the sector chosen.
  const pointer = mesh(group, new THREE.ConeGeometry(0.09, 0.26, 4), brass, hub.x, hub.y + R + 0.1, hub.z + 0.06);
  pointer.rotation.z = Math.PI;
  // Bulbs around the frame: they chase while the wheel turns, and glow still otherwise.
  const BULBS = 30;
  const bulbOn = glow(0xfff3c4);
  const bulbOff = glow(0x8a6a2a);
  const bulbs = Array.from({ length: BULBS }, (_, i) => {
    const a = (i / BULBS) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), bulbOn);
    b.position.set(hub.x + Math.sin(a) * (R + 0.17), hub.y + Math.cos(a) * (R + 0.17), hub.z - 0.01);
    group.add(b);
    return b;
  });
  interactables.push(proxy(group, [2.6, 2.7, 0.9], [hub.x, 1.45, hub.z + 0.2], target("roue")));
  // The camera takes in the wheel and the card floating at its left.
  subject("roue", [-0.7, 1.6, hub.z], 4.8, 0, 0.06, 5.4);

  // ---- The card dealt, floating beside the wheel ----------------------------------------------------------
  const cardHome = new THREE.Vector3(-1.62, 1.5, stage.z + 0.3);
  const cardGroup = new THREE.Group();
  cardGroup.position.copy(cardHome);
  cardGroup.rotation.y = 0.35;
  cardGroup.visible = false;
  group.add(cardGroup);
  const flip = new THREE.Group();
  cardGroup.add(flip);
  const cardSize = [0.5, 0.75] as const;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(...cardSize), new THREE.MeshBasicMaterial({ toneMapped: false }));
  back.position.z = 0.004;
  flip.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(...cardSize), new THREE.MeshBasicMaterial({ toneMapped: false }));
  face.rotation.y = Math.PI;
  face.position.z = -0.004;
  flip.add(face);
  mesh(flip, new THREE.BoxGeometry(cardSize[0] + 0.03, cardSize[1] + 0.03, 0.006), std(0xd9a93a, 0.3, 0.8));
  const cardHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("245,210,122"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  cardHalo.scale.set(1.3, 1.5, 1);
  cardHalo.position.z = -0.05;
  cardGroup.add(cardHalo);

  // ---- Nova, the AI croupier: a hologram of light on a glowing disc ------------------------------------
  const novaAt = new THREE.Vector3(2.05, 0, stage.z + 0.6);
  const nova = new THREE.Group();
  nova.position.copy(novaAt);
  nova.rotation.y = -0.6;
  group.add(nova);
  const body = new THREE.Group();
  nova.add(body);
  const holo = glow(0x22d3ee, 0.32);
  const wire = new THREE.MeshBasicMaterial({ color: 0x67e8f9, wireframe: true, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const part = (geometry: THREE.BufferGeometry, x: number, y: number, z = 0, rz = 0) => {
    for (const material of [holo, wire]) {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.rotation.z = rz;
      body.add(m);
    }
  };
  part(new THREE.CapsuleGeometry(0.2, 0.55, 6, 16), 0, 1.05); // the body
  part(new THREE.CylinderGeometry(0.06, 0.3, 0.6, 20, 1, true), 0, 0.55); // a robe of light down to the disc
  part(new THREE.SphereGeometry(0.15, 20, 14), 0, 1.62); // the head
  part(new THREE.CapsuleGeometry(0.05, 0.42, 4, 10), -0.27, 1.1, 0.04, 0.35); // the arms, one held out to the wheel
  part(new THREE.CapsuleGeometry(0.05, 0.42, 4, 10), 0.3, 1.2, 0.1, -0.9);
  // Eyes and the circuit lines across the body.
  for (const x of [-0.05, 0.05]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), glow(0xffffff));
    eye.position.set(x, 1.64, 0.13);
    body.add(eye);
  }
  const veins: number[] = [];
  for (let i = 0; i < 7; i += 1) {
    const y = 0.8 + i * 0.09;
    const x = (rand(i + 300) - 0.5) * 0.18;
    veins.push(x, y, 0.2, x + 0.06, y + 0.06, 0.19, x + 0.06, y + 0.06, 0.19, x + 0.06, y + 0.14, 0.18);
  }
  const veinGeometry = new THREE.BufferGeometry();
  veinGeometry.setAttribute("position", new THREE.Float32BufferAttribute(veins, 3));
  body.add(new THREE.LineSegments(veinGeometry, new THREE.LineBasicMaterial({ color: 0xe0f2fe, toneMapped: false, transparent: true, opacity: 0.8 })));
  // The disc of light it stands on, and its glow on the floor.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.05, 48), glow(0x0891b2));
  disc.position.y = 0.025;
  nova.add(disc);
  const discRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.015, 6, 64), glow(0x67e8f9));
  discRing.rotation.x = Math.PI / 2;
  discRing.position.y = 0.055;
  nova.add(discRing);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({ map: glowTexture("34,211,238"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  nova.add(pool);
  // Its badge, « NOVA · IA GUIDE », above it, and three chips turning around it.
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.225),
    new THREE.MeshBasicMaterial({ map: labelTexture("NOVA · IA GUIDE", "#22d3ee"), transparent: true, toneMapped: false }),
  );
  badge.position.y = 2.02;
  nova.add(badge);
  const chips = Array.from({ length: 3 }, (_, i) => {
    const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.014, 20), glow([0xf5d27a, 0x8b5cf6, 0x22d3ee][i]));
    const a = (i * Math.PI * 2) / 3;
    chip.position.set(Math.cos(a) * 0.55, 1.2, Math.sin(a) * 0.55);
    chip.rotation.z = 0.6;
    nova.add(chip);
    return chip;
  });
  const novaLight = new THREE.PointLight(0x22d3ee, highQuality ? 4 : 3, 4, 1.8);
  novaLight.position.set(0, 1.3, 0.4);
  nova.add(novaLight);
  interactables.push(proxy(nova, [0.9, 2.1, 0.9], [0, 1.05, 0], target("nova")));
  subject("nova", [novaAt.x, 1.2, novaAt.z], 3, -0.6, 0.08, 4.2);

  // ---- The spotlights: violet, cyan and gold, on the stage ----------------------------------------------
  const beams: THREE.Mesh[] = [];
  const spots: [number, number, number, number][] = [
    [0x8b5cf6, -2.4, high - 0.05, stage.z + 1.6],
    [0x22d3ee, 2.6, high - 0.05, stage.z + 1.4],
    [0xf5b400, 0, high - 0.05, stage.z + 2.2],
  ];
  for (const [color, x, y, z] of spots) {
    const light = new THREE.SpotLight(color, highQuality ? 38 : 30, 9, 0.42, 0.6, 1.4);
    light.position.set(x, y, z);
    light.target.position.set(0, 0.8, stage.z);
    if (highQuality && color === 0xf5b400) {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
    }
    group.add(light, light.target);
    mesh(group, new THREE.CylinderGeometry(0.08, 0.11, 0.2, 16), std(0x111111, 0.4, 0.8), x, y - 0.1, z).castShadow = false;
    // The beam in the air: a faint cone from the lamp to the stage.
    const from = new THREE.Vector3(x, y - 0.2, z);
    const to = new THREE.Vector3(0, 0.6, stage.z);
    const length = from.distanceTo(to);
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, length, 32, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    );
    beam.position.copy(from).add(to).multiplyScalar(0.5);
    beam.lookAt(to);
    beam.rotateX(-Math.PI / 2);
    group.add(beam);
    beams.push(beam);
  }

  // ---- What the page shows, and the motion ----------------------------------------------------------------
  let turn = 0;
  let spin: { from: number; to: number; start: number; ms: number } | null = null;
  let lastStop = "";
  let cardKey = "";
  let flipGoal = 0;
  let flipNow = 0;
  const textures: THREE.Texture[] = [];
  const setTurn = (value: number) => {
    turn = value;
    wheel.rotation.z = -turn; // the wheel turns clockwise, as seen by the visitor
  };
  const ease = (from: number, to: number, dt: number) => (reducedMotion ? to : from + (to - from) * (1 - Math.exp(-dt * 4)));

  return {
    interactables,
    subjects,
    colliders: [
      { x0: stage.x - stage.r, x1: stage.x + stage.r, z0: stage.z - stage.r, z1: stage.z + stage.r },
      { x0: novaAt.x - 0.45, x1: novaAt.x + 0.45, z0: novaAt.z - 0.45, z1: novaAt.z + 0.45 },
    ],
    show(view) {
      if (view.stop) {
        const index = sectorOf(view.stop.room);
        const key = `${view.stop.room}:${view.stop.spin}`;
        if (index >= 0 && key !== lastStop) {
          const ms = spinDuration(reducedMotion);
          if (view.stop.spin === 0 || ms === 0) {
            spin = null;
            setTurn(stopAngle(index));
          } else {
            spin = { from: turn, to: spinTarget(turn, index), start: performance.now(), ms };
          }
          lastStop = key;
        }
      }
      const card = view.card;
      cardGroup.visible = card !== null;
      if (!card) {
        cardKey = "";
        flipGoal = flipNow = 0;
        flip.rotation.y = 0;
        return;
      }
      const key = `${card.title}|${card.revealed ? "1" : "0"}`;
      if (key === cardKey) return;
      const fresh = !cardKey.startsWith(`${card.title}|`);
      cardKey = key;
      for (const t of textures.splice(0)) t.dispose();
      // The face down shows the title and the room; the face up is drawn only once the card is turned over.
      const down = casinoCardTexture({ title: card.title, roomName: card.roomName, revealed: null });
      textures.push(down);
      back.material.map = down;
      back.material.needsUpdate = true;
      if (card.revealed) {
        const up = casinoCardTexture(card);
        textures.push(up);
        face.material.map = up;
        face.material.needsUpdate = true;
      }
      face.visible = card.revealed !== null;
      flipGoal = card.revealed ? Math.PI : 0;
      if (fresh) {
        flipNow = card.revealed ? Math.PI : 0;
        flip.rotation.y = flipNow;
      }
    },
    tick(time, dt) {
      if (spin) {
        const t = (performance.now() - spin.start) / spin.ms;
        setTurn(spin.from + (spin.to - spin.from) * spinEase(t));
        if (t >= 1) spin = null;
      }
      // The bulbs chase while the wheel turns; still, every other one is lit.
      const chase = spin && !reducedMotion ? Math.floor(time * 18) : -1;
      bulbs.forEach((b, i) => (b.material = chase >= 0 ? ((i + chase) % 3 === 0 ? bulbOn : bulbOff) : i % 2 === 0 ? bulbOn : bulbOff));
      flipNow = ease(flipNow, flipGoal, dt);
      flip.rotation.y = flipNow;
      if (reducedMotion) return;
      cardGroup.position.y = cardHome.y + Math.sin(time * 1.3) * 0.03;
      body.position.y = Math.sin(time * 1.1) * 0.04;
      badge.position.y = 2.02 + Math.sin(time * 1.1) * 0.04;
      holo.opacity = 0.28 + 0.06 * Math.sin(time * 7.3) * Math.sin(time * 2.1);
      chips.forEach((chip, i) => {
        const a = time * 0.8 + (i * Math.PI * 2) / 3;
        chip.position.set(Math.cos(a) * 0.55, 1.2 + Math.sin(time * 1.4 + i) * 0.15, Math.sin(a) * 0.55);
        chip.rotation.set(time + i, 0, 0.6);
      });
      (traces.material as THREE.LineBasicMaterial).color.setHSL(0.73 + 0.03 * Math.sin(time * 0.6), 0.9, 0.62);
      for (const beam of beams) (beam.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.02 * Math.sin(time * 0.9 + beam.position.x);
    },
  };
}
