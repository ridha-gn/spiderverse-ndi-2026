// The two arrows of the security room's coffee corner (museum only, snack-gate.ts): while the room waits for the
// visitor's coffee and snack, a bright arrow floats above the coffee machine and another above the snacks,
// bobbing and slowly turning so a juror's eye follows them. Each one goes as soon as its item is taken. With
// reduced motion they stay still.

import * as THREE from "three";

export type SnackArrows = {
  group: THREE.Group;
  show(arrows: { coffee: boolean; snack: boolean }): void;
  tick(time: number): void;
};

/** Where each arrow's tip floats: just above the machine, and above the snacks' basket (the room's coordinates). */
export const ARROW_SPOTS = {
  coffee: { x: 9.6, y: 1.7, z: -2.45 },
  snack: { x: 9.35, y: 1.32, z: -1.3 },
} as const;
/** How far they bob (metres) and how fast (per second), and how fast they turn (radians per second). */
const BOB = { height: 0.1, rate: 2.4 };
const SPIN = 1.2;
/** The design tokens' warning amber, lit so it reads in the dim room. */
const AMBER = 0xf59e0b;

function arrow(material: THREE.Material): THREE.Group {
  // Pointing down: the head's tip at the group's origin, the shaft above it.
  const group = new THREE.Group();
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), material);
  head.rotation.x = Math.PI;
  head.position.y = 0.1;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), material);
  shaft.position.y = 0.3;
  group.add(head, shaft);
  return group;
}

export function buildSnackArrows(reducedMotion: boolean): SnackArrows {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: AMBER, toneMapped: false });
  const arrows = { coffee: arrow(material), snack: arrow(material) };
  for (const [item, a] of Object.entries(arrows) as [keyof typeof arrows, THREE.Group][]) {
    const at = ARROW_SPOTS[item];
    a.position.set(at.x, at.y, at.z);
    a.visible = false;
    a.renderOrder = 5;
    group.add(a);
  }
  return {
    group,
    show(shown) {
      arrows.coffee.visible = shown.coffee;
      arrows.snack.visible = shown.snack;
    },
    tick(time) {
      if (reducedMotion) return;
      for (const [item, a] of Object.entries(arrows) as [keyof typeof arrows, THREE.Group][]) {
        if (!a.visible) continue;
        // The two out of step, so the eye goes from one to the other.
        const phase = item === "coffee" ? 0 : Math.PI;
        a.position.y = ARROW_SPOTS[item].y + BOB.height * (0.5 + 0.5 * Math.sin(time * BOB.rate + phase));
        a.rotation.y = time * SPIN;
      }
    },
  };
}
