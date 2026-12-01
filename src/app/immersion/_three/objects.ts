// The exhibits as real 3D objects, built from simple shapes in code (original
// work, no downloaded models). One builder per icon name of the museum content;
// anything without a builder yet gets a neutral gem.

import * as THREE from "three";

export type ExhibitObject = {
  group: THREE.Group;
  /** Optional animation, called every frame with the time in seconds. */
  tick?: (time: number) => void;
};

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const gold = () => std(0xe2b24a, 0.26, 1);
const white = () => std(0xf0f0ec, 0.42, 0.1);
const dark = () => std(0x23252f, 0.6, 0.5);
const glow = (color: number, intensity = 1.6) => std(color, 0.5, 0, { emissive: color, emissiveIntensity: intensity });

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function comete(): ExhibitObject {
  const group = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(0.2, 3);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i);
    v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 17) + 0.11 * Math.cos(v.y * 23 + v.z * 11));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const rock = mesh(geometry, std(0x6a655d, 0.95, 0));
  rock.scale.set(1.3, 0.9, 1);
  group.add(rock);
  // Philae, the little lander.
  const lander = new THREE.Group();
  lander.add(mesh(new THREE.BoxGeometry(0.07, 0.05, 0.07), gold(), 0, 0.06, 0));
  for (let i = 0; i < 3; i += 1) {
    const leg = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09), white(), 0, 0.02, 0);
    leg.rotation.z = 0.7;
    const pivot = new THREE.Group();
    pivot.rotation.y = (i * Math.PI * 2) / 3;
    leg.position.x = 0.045;
    pivot.add(leg);
    lander.add(pivot);
  }
  lander.position.set(0.03, 0.17, 0.02);
  group.add(lander);
  return { group };
}

function onde(): ExhibitObject {
  const group = new THREE.Group();
  const pair = new THREE.Group();
  pair.add(mesh(new THREE.SphereGeometry(0.05, 24, 16), std(0x08080c, 0.25, 0.9), 0.075, 0, 0));
  pair.add(mesh(new THREE.SphereGeometry(0.038, 24, 16), std(0x08080c, 0.25, 0.9), -0.075, 0, 0));
  group.add(pair);
  const rings = [0.15, 0.21, 0.27].map((radius) => {
    const ring = mesh(new THREE.TorusGeometry(radius, 0.005, 8, 72), glow(0xa9b8ff, 1.8));
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    return ring;
  });
  group.rotation.z = 0.35;
  return {
    group,
    tick: (time) => {
      pair.rotation.y = time * 2.6;
      rings.forEach((ring, index) => ring.scale.setScalar(1 + 0.07 * Math.sin(time * 2.6 - index * 1.1)));
    },
  };
}

function fusee(): ExhibitObject {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 24), white(), 0, 0.04, 0));
  group.add(mesh(new THREE.ConeGeometry(0.045, 0.1, 24), white(), 0, 0.27, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 24), dark(), 0, 0.17, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.05, 20), dark(), 0, -0.165, 0));
  for (let i = 0; i < 4; i += 1) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = mesh(new THREE.BoxGeometry(0.012, 0.17, 0.02), dark(), 0.085, -0.15, 0);
    leg.rotation.z = -0.62;
    pivot.add(leg);
    group.add(pivot);
  }
  // The landing pad it came back to.
  group.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.014, 40), dark(), 0, -0.225, 0));
  const ring = mesh(new THREE.TorusGeometry(0.19, 0.006, 8, 64), glow(0xf2f2ee, 1.2), 0, -0.214, 0);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return { group };
}

function trouNoir(): ExhibitObject {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 })));
  const disk = mesh(new THREE.TorusGeometry(0.2, 0.05, 16, 80), glow(0xff8a2a, 1.9));
  disk.rotation.x = Math.PI / 2;
  disk.scale.set(1, 1, 0.22);
  group.add(disk);
  const halo = mesh(new THREE.TorusGeometry(0.108, 0.007, 8, 64), glow(0xffd9a0, 2.2));
  group.add(halo);
  group.rotation.set(0.35, 0, 0.2);
  return { group, tick: (time) => (disk.rotation.z = time * 0.6) };
}

function telescope(): ExhibitObject {
  const group = new THREE.Group();
  const mirror = new THREE.CylinderGeometry(0.06, 0.06, 0.012, 6);
  const spots: [number, number][] = [[0, 0]];
  for (let i = 0; i < 6; i += 1) {
    const angle = Math.PI / 6 + (i * Math.PI) / 3;
    spots.push([Math.cos(angle) * 0.108, Math.sin(angle) * 0.108]);
  }
  for (const [x, y] of spots) {
    const hexagon = mesh(mirror, gold(), x, y + 0.06, 0);
    hexagon.rotation.x = Math.PI / 2;
    group.add(hexagon);
  }
  group.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 16), dark(), 0, 0.06, 0.24)).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i += 1) {
    const angle = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const strut = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3), dark(), Math.cos(angle) * 0.08, 0.06 + Math.sin(angle) * 0.08, 0.12);
    strut.rotation.x = Math.PI / 2;
    strut.rotation.z = Math.cos(angle) * 0.5;
    group.add(strut);
  }
  const shield = mesh(new THREE.BoxGeometry(0.56, 0.01, 0.3), std(0xc9b8d8, 0.3, 0.8), 0, -0.14, 0.08);
  group.add(shield);
  group.rotation.set(-0.25, 0.5, 0);
  return { group };
}

function pousse(): ExhibitObject {
  const group = new THREE.Group();
  const mound = mesh(new THREE.SphereGeometry(0.2, 32, 16), std(0x8d8a86, 1, 0), 0, -0.16, 0);
  mound.scale.y = 0.34;
  group.add(mound);
  const green = () => std(0x3fae5a, 0.6, 0);
  group.add(mesh(new THREE.CylinderGeometry(0.007, 0.01, 0.2, 10), green(), 0, -0.02, 0));
  for (const side of [-1, 1]) {
    const leaf = mesh(new THREE.SphereGeometry(0.07, 20, 12), green(), side * 0.055, 0.1, 0);
    leaf.scale.set(1, 0.14, 0.5);
    leaf.rotation.z = side * 0.6;
    group.add(leaf);
  }
  return { group };
}

function antenne(): ExhibitObject {
  const group = new THREE.Group();
  const profile = Array.from({ length: 12 }, (_, i) => {
    const radius = i * 0.021;
    return new THREE.Vector2(radius, radius * radius * 2.4);
  });
  const dish = new THREE.Group();
  dish.add(mesh(new THREE.LatheGeometry(profile, 48), std(0xeeeeea, 0.4, 0.3, { side: THREE.DoubleSide })));
  dish.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2), dark(), 0, 0.1, 0));
  dish.add(mesh(new THREE.SphereGeometry(0.016, 16, 12), gold(), 0, 0.2, 0));
  dish.rotation.x = -0.6;
  dish.position.y = 0.02;
  group.add(dish);
  group.add(mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.18, 12), dark(), 0, -0.1, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 32), dark(), 0, -0.2, 0));
  return { group };
}

function gem(): ExhibitObject {
  const group = new THREE.Group();
  group.add(mesh(new THREE.OctahedronGeometry(0.2, 0), std(0xcecbf6, 0.2, 0.6)));
  return { group };
}

const BUILDERS: Record<string, () => ExhibitObject> = {
  comete,
  onde,
  fusee,
  "trou-noir": trouNoir,
  telescope,
  pousse,
  antenne,
};

/** Builds the object for an exhibit and scales it to fit its display case. */
export function makeObject(icon: string): ExhibitObject {
  const object = (BUILDERS[icon] ?? gem)();
  const box = new THREE.Box3().setFromObject(object.group);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const scale = 0.56 / Math.max(size.x, size.y, size.z);
  const holder = new THREE.Group();
  object.group.position.sub(centre);
  holder.add(object.group);
  holder.scale.setScalar(scale);
  return { group: holder, tick: object.tick };
}
