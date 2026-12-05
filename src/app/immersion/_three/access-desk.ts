// The two access badges on the reception counter (access-badges.ts), between the
// visitor's badge reader and the receptionist's screen: each card stands in a small
// brass holder, leaning back so that the visitor reads it from where they stand.
// Pointed at, a card lifts and glows in its challenge's colour; scanned, it glides
// onto the reader and lies there until the visitor comes back to the reception.

import * as THREE from "three";
import { V, box, mat, put } from "./kit";
import { ACCESS_BADGES, accessCard, type AccessBadgeId, type AccessState } from "./access-badges";
import { RECEPTION } from "./reception-plan";
import { accessBadgeTexture } from "./textures";
import type { Target } from "./world";

/** A card a little larger than a real one, so that its name can be read from the visitor's side of the counter. */
const CARD = { width: 0.17, height: 0.106, depth: 0.003 };
/** How far the cards lean back from upright. */
const LEAN = THREE.MathUtils.degToRad(26);
/** Where the holder stands on the counter (the reader is at z = 0.85, the screen at z = −0.95). */
const HOLDER = { x: RECEPTION.desk.x0 + 0.27, z: -0.12, spacing: 0.4 };

export type AccessDesk = {
  group: THREE.Group;
  /** Invisible boxes around the cards: what the visitor points at. */
  proxies: THREE.Mesh[];
  /** Each frame: where the sequence is, and which card the visitor points at. */
  tick(dt: number, state: AccessState, hover: AccessBadgeId | null): void;
};

/**
 * `pad` is the middle of the reader's glass and `padNormal` the way it faces: a scanned card lies on it.
 * The group is built in the hall's coordinates.
 */
export function buildAccessDesk(pad: THREE.Vector3, padNormal: THREE.Vector3, reducedMotion: boolean): AccessDesk {
  const group = new THREE.Group();
  const brass = mat(0xbcc4d0, 0.28, 0.9); // brushed steel, like the hall's trim
  const top = RECEPTION.desk.height;
  // The holder: a brass foot with a slot for each card.
  const length = HOLDER.spacing * (ACCESS_BADGES.length - 1) + CARD.width + 0.08;
  box(group, 0.07, 0.016, length, brass, HOLDER.x + 0.012, top + 0.008, HOLDER.z);

  const facing = V(-Math.cos(LEAN), Math.sin(LEAN), 0); // towards the visitor, tilted up
  const onPad = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), padNormal.clone().negate(), V(0, 1, 0)));
  const standing = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), facing.clone().negate(), V(0, 1, 0)));
  const resting = pad.clone().addScaledVector(padNormal, 0.012);
  const glowLight = put(group, new THREE.PointLight(0xffffff, 0, 1.2, 2), 0, 0, 0);

  const cards = ACCESS_BADGES.map((badge, i) => {
    const z = HOLDER.z + (i - (ACCESS_BADGES.length - 1) / 2) * HOLDER.spacing;
    const home = V(HOLDER.x, top + 0.016 + (CARD.height / 2) * Math.cos(LEAN), z);
    const colour = new THREE.Color(badge.colour);
    const edge = mat(0xe4e6f0, 0.5);
    const face = new THREE.MeshStandardMaterial({ map: accessBadgeTexture(badge), roughness: 0.4 });
    const rig = put(group, new THREE.Group(), home.x, home.y, home.z);
    rig.quaternion.copy(standing);
    const card = new THREE.Mesh(new THREE.BoxGeometry(CARD.width, CARD.height, CARD.depth), [edge, edge, edge, edge, face, mat(0xf6f7fb, 0.5)]);
    card.castShadow = true;
    rig.add(card);
    // The glow: a soft frame of the badge's colour around the card.
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD.width + 0.05, CARD.height + 0.05),
      new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    halo.position.z = -0.004;
    rig.add(halo);
    // The holder's slot.
    box(group, 0.03, 0.02, CARD.width + 0.02, brass, HOLDER.x, top + 0.026, z);

    const target: Target = { kind: "access", id: badge.id, name: badge.name };
    const proxy = put(
      group,
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })),
      home.x,
      home.y + 0.04,
      home.z,
    );
    proxy.userData.target = target;
    return { badge, home, rig, halo, proxy, lift: 0, glow: 0, colour };
  });

  const at = V();
  return {
    group,
    proxies: cards.map((c) => c.proxy),
    tick(dt, state, hover) {
      let brightest: (typeof cards)[number] | null = null;
      for (const c of cards) {
        const k = accessCard(state, c.badge.id);
        const pointed = hover === c.badge.id && state.phase === "idle";
        // Lifts a little and glows when pointed at; glows while it is being read.
        const glowGoal = pointed ? 1 : k > 0 && (state.phase === "scan" || state.phase === "granted") ? 0.8 : 0;
        const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
        c.lift += ((pointed ? 1 : 0) - c.lift) * ease;
        c.glow += (glowGoal - c.glow) * ease;
        at.copy(c.home).y += 0.028 * c.lift;
        // From the holder to the reader along an arc, turning to lie flat on the glass.
        at.lerp(resting, k).y += Math.sin(Math.PI * k) * 0.12;
        c.rig.position.copy(at);
        c.rig.quaternion.slerpQuaternions(standing, onPad, k);
        (c.halo.material as THREE.MeshBasicMaterial).opacity = 0.6 * c.glow;
        if (!brightest || c.glow > brightest.glow) brightest = c;
      }
      if (brightest && brightest.glow > 0.01) {
        glowLight.color.copy(brightest.colour);
        // Behind the card and low, so that it colours the counter around it without burning its face.
        glowLight.position.copy(brightest.rig.position).add(V(0.08, -0.03, 0));
        glowLight.intensity = 0.35 * brightest.glow;
      } else {
        glowLight.intensity = 0;
      }
    },
  };
}
