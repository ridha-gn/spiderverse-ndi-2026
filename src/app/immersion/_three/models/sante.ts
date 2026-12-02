// Salle Santé: one model per exhibit, built in code (original work).

import * as THREE from "three";
import { TAU, V, around, ball, box, copies, cyl, dark, dna, glass, glow, hoop, lathe, lumpy, mat, noise, part, put, steel, tube, white, type ExhibitObject } from "../kit";
import { real } from "../assets";
import { dialTexture, linesTexture } from "../textures";

/** 2012 · CRISPR-Cas9: a protein, guided by a strand of RNA, cuts DNA at a chosen place. */
export function crispr(): ExhibitObject {
  const group = new THREE.Group();
  // The team's scale model, shown at once; then the real molecule takes its place: the Cas9 protein
  // with its guide RNA and the DNA it holds (structure 5F9R of the Protein Data Bank, coloured by chain).
  const maquette = put(group, new THREE.Group());
  const strand = dna(maquette, 0.05, 0.62, 3.2);
  strand.rotation.z = Math.PI / 2;
  // The Cas9 protein: a large, lumpy, two-lobed shape gripping the DNA.
  const protein = mat(0x8fd3c8, 0.55, 0, { transparent: true, opacity: 0.62 });
  const lobes = put(maquette, new THREE.Group());
  part(lobes, lumpy(0.15, (d) => 1 + 0.2 * noise(d, 2.4, 2) + 0.08 * noise(d, 6, 3)), protein, 0.0, 0.06, 0).scale.set(1.1, 0.85, 1);
  part(lobes, lumpy(0.11, (d) => 1 + 0.22 * noise(d, 2.8, 7) + 0.08 * noise(d, 6.5, 1)), protein, 0.03, -0.09, 0.02).scale.set(1.25, 0.8, 1);
  // The guide RNA, threaded through the protein.
  tube(maquette, [V(-0.2, 0.2, 0.08), V(-0.1, 0.16, 0.1), V(-0.02, 0.08, 0.07), V(0.04, 0.02, 0.06), V(0.1, 0.0, 0.07), V(0.16, 0.06, 0.1), V(0.14, 0.15, 0.12), V(0.07, 0.19, 0.1)], 0.009, mat(0xffa94d, 0.4));
  // Where the cut happens.
  const cut = ball(maquette, 0.022, glow(0xfff2b0, 2.4), 0.0, 0.0, 0.0, 16);
  real(maquette, "sante-01/cas9.glb", {
    rotate: [0, Math.PI / 2, 0],
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) Object.assign(child.material as THREE.MeshStandardMaterial, { roughness: 0.5, metalness: 0.05 });
      }),
  });
  return {
    group,
    tick: (time) => {
      lobes.scale.setScalar(1 + 0.025 * Math.sin(time * 1.4));
      cut.scale.setScalar(1 + 0.35 * Math.sin(time * 3.2));
    },
  };
}

/** 2020 · The poliovirus: a capsid of sixty repeated units, shown here much enlarged. */
export function poliovirus(): ExhibitObject {
  const group = new THREE.Group();
  const maquette = put(group, new THREE.Group());
  ball(maquette, 0.2, mat(0x30395e, 0.8), 0, 0, 0, 40);
  // Bumps placed on the vertices of a subdivided icosahedron, in three families
  // (the usual blue / green / red convention for the three surface proteins).
  const base = new THREE.IcosahedronGeometry(1, 3);
  const seen = new Map<string, THREE.Vector3>();
  const position = base.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const v = V().fromBufferAttribute(position, i).normalize();
    seen.set(`${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`, v);
  }
  base.dispose();
  const points = [...seen.values()];
  const five = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const peaks = Array.from({ length: five.count }, (_, i) => V().fromBufferAttribute(five, i).normalize());
  const families: THREE.Vector3[][] = [[], [], []];
  for (const p of points) {
    const closest = Math.max(...peaks.map((peak) => peak.dot(p)));
    families[closest > 0.965 ? 0 : closest > 0.9 ? 1 : 2].push(p);
  }
  const bead = new THREE.SphereGeometry(1, 12, 8);
  const colours = [0x5b8def, 0x58c48a, 0xe2606c];
  const heights = [0.228, 0.212, 0.2];
  const sizes = [0.03, 0.027, 0.025];
  families.forEach((family, k) =>
    copies(maquette, bead, mat(colours[k], 0.5), family.length, (i, o) => {
      o.position.copy(family[i]).multiplyScalar(heights[k]);
      o.scale.setScalar(sizes[k]);
    }),
  );
  // The real thing: the shell of the poliovirus, from its measured structure (PDB 2PLV).
  real(maquette, "sante-02/poliovirus.glb", {
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) (child.material as THREE.MeshStandardMaterial).roughness = 0.55;
      }),
  });
  return { group };
}

/** 2021 · A first malaria vaccine: a vial and the syringe that delivers it. */
export function vaccin(): ExhibitObject {
  const group = new THREE.Group();
  // The vial: glass, liquid, rubber stopper, aluminium crimp and a paper label.
  const vial = put(group, new THREE.Group(), -0.1, 0, 0);
  lathe(vial, [[0, 0], [0.07, 0], [0.074, 0.01], [0.074, 0.2], [0.066, 0.225], [0.04, 0.24], [0.04, 0.27], [0.046, 0.275]], glass(0xe8f4ff, 0.26), 0, -0.14, 0);
  cyl(vial, 0.068, 0.068, 0.12, mat(0xf3e9c6, 0.25, 0, { transparent: true, opacity: 0.8 }), 0, -0.075, 0, 32);
  cyl(vial, 0.044, 0.044, 0.02, mat(0x8a8f99, 0.7), 0, 0.14, 0, 24);
  cyl(vial, 0.049, 0.049, 0.03, steel(), 0, 0.15, 0, 24);
  cyl(vial, 0.03, 0.03, 0.004, mat(0x2f7dd1, 0.5), 0, 0.167, 0, 24);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0752, 0.0752, 0.1, 32, 1, true, -1.2, 2.4),
    mat(0xffffff, 0.8, 0, { map: linesTexture("#ffffff", ["#14172b", "#0f766e", "#6b7088"], 6, 256, 128) }),
  );
  put(vial, label, 0, -0.05, 0);

  // The syringe, lying at an angle against the vial.
  const syringe = put(group, new THREE.Group(), 0.11, -0.03, 0.05);
  syringe.rotation.set(0.2, 0.3, -0.9);
  cyl(syringe, 0.022, 0.022, 0.24, glass(0xf2f8ff, 0.3), 0, 0, 0, 24);
  cyl(syringe, 0.019, 0.019, 0.1, mat(0xf3e9c6, 0.25, 0, { transparent: true, opacity: 0.8 }), 0, -0.065, 0, 20);
  cyl(syringe, 0.02, 0.02, 0.012, dark(), 0, -0.012, 0, 20); // plunger seal
  cyl(syringe, 0.006, 0.006, 0.2, white(), 0, 0.09, 0, 10); // plunger rod
  cyl(syringe, 0.024, 0.024, 0.006, white(), 0, 0.192, 0, 20);
  box(syringe, 0.075, 0.006, 0.03, white(), 0, 0.12, 0); // finger flange
  cyl(syringe, 0.008, 0.012, 0.03, mat(0x2f7dd1, 0.5), 0, -0.135, 0, 14); // needle hub
  cyl(syringe, 0.0014, 0.0014, 0.1, steel(), 0, -0.2, 0, 6);
  for (let i = 0; i < 9; i += 1) box(syringe, i % 2 ? 0.01 : 0.018, 0.0015, 0.001, dark(), 0.012, -0.1 + i * 0.02, 0.0215);
  return { group };
}

/** 2022 · Child survival: a baby scale, the plain instrument of every check-up that saves lives. */
export function balance(): ExhibitObject {
  const group = new THREE.Group();
  const enamel = mat(0xe9eef2, 0.35, 0.1);
  box(group, 0.36, 0.05, 0.24, enamel, 0, -0.17, 0);
  box(group, 0.3, 0.012, 0.19, mat(0x9aa3ad, 0.5, 0.6), 0, -0.14, 0);
  cyl(group, 0.022, 0.03, 0.08, steel(), 0, -0.1, 0, 20);
  // The cradle: a shallow curved tray with a soft blanket.
  const tray = part(group, new THREE.CylinderGeometry(0.13, 0.13, 0.4, 40, 1, true, Math.PI + 0.35, Math.PI - 0.7), mat(0xf6f8fa, 0.4, 0.1, { side: THREE.DoubleSide }), 0, 0.055, 0);
  tray.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    const rim = part(group, new THREE.TorusGeometry(0.13, 0.006, 8, 32, Math.PI - 0.7), steel(), side * 0.2, 0.055, 0);
    rim.rotation.set(0, Math.PI / 2, Math.PI + 0.35);
  }
  const blanket = part(group, new THREE.SphereGeometry(0.11, 28, 16), mat(0xf4c7a8, 0.95), 0, -0.035, 0);
  blanket.scale.set(1.5, 0.28, 0.8);
  // The dial, with a needle that settles like a real scale.
  const dial = put(group, new THREE.Group(), 0, -0.165, 0.121);
  cyl(dial, 0.052, 0.052, 0.012, steel(), 0, 0.02, 0, 40).rotation.x = Math.PI / 2;
  part(dial, new THREE.CircleGeometry(0.046, 40), new THREE.MeshBasicMaterial({ map: dialTexture(), toneMapped: false }), 0, 0.02, 0.0065);
  const needle = put(dial, new THREE.Group(), 0, 0.02, 0.008);
  box(needle, 0.003, 0.04, 0.001, mat(0xd0342c, 0.5), 0, 0.018, 0);
  cyl(needle, 0.005, 0.005, 0.003, dark(), 0, 0, 0, 12).rotation.x = Math.PI / 2;
  around(4, (angle) => cyl(group, 0.016, 0.018, 0.012, dark(), Math.cos(angle) * 0.19, -0.2, Math.sin(angle) * 0.11, 12), Math.PI / 4);
  return { group, tick: (time) => (needle.rotation.z = -1.1 + 0.05 * Math.sin(time * 2.1) * Math.exp(-((time % 9) / 3))) };
}

/** 2023 · Messenger RNA vaccines: a droplet of fat (cut open here) protecting a strand of RNA. */
export function arnMessager(): ExhibitObject {
  const group = new THREE.Group();
  const directions: THREE.Vector3[] = [];
  const total = 620;
  for (let i = 0; i < total; i += 1) {
    // Evenly spread points on a sphere (golden-angle spiral), minus one open quarter.
    const y = 1 - (2 * (i + 0.5)) / total;
    const r = Math.sqrt(1 - y * y);
    const angle = i * 2.399963;
    const d = V(Math.cos(angle) * r, y, Math.sin(angle) * r);
    if (!(d.x > 0.05 && d.z > 0.05 && d.y > -0.15)) directions.push(d);
  }
  const head = new THREE.SphereGeometry(1, 10, 8);
  const tail = new THREE.CylinderGeometry(1, 0.6, 1, 6);
  copies(group, head, mat(0x7fb6f5, 0.5), directions.length, (i, o) => {
    o.position.copy(directions[i]).multiplyScalar(0.24);
    o.scale.setScalar(0.014);
  });
  copies(group, tail, mat(0xf2e3b3, 0.7), directions.length, (i, o) => {
    o.position.copy(directions[i]).multiplyScalar(0.212);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), directions[i]);
    o.scale.set(0.006, 0.04, 0.006);
  });
  copies(group, head, mat(0xf5a3c0, 0.5), 60, (i, o) => {
    o.position.copy(directions[(i * 9) % directions.length]).multiplyScalar(0.246);
    o.scale.setScalar(0.017);
  });
  // The RNA strand folded inside.
  const path: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i += 1) {
    const t = i / 90;
    const a = t * TAU * 4.5;
    const r = 0.06 + 0.07 * Math.sin(t * Math.PI);
    path.push(V(Math.cos(a) * r, (t - 0.5) * 0.24 + 0.03 * Math.sin(a * 2.3), Math.sin(a) * r * Math.cos(t * 3)));
  }
  const strand = tube(group, path, 0.008, mat(0xff8f3d, 0.4, 0, { emissive: 0x7a2c00, emissiveIntensity: 0.5 }));
  // What the recipe is for: the spike protein that our cells learn to make. First a rough shape,
  // then the real molecule (PDB 6VSB).
  const spike = put(group, new THREE.Group(), 0.16, 0.36, 0.14);
  part(spike, lumpy(0.06, (d) => 1 + 0.25 * noise(d, 2.4, 3)), mat(0xc9a3d9, 0.6)).scale.set(1, 1.5, 1);
  real(spike, "sante-05/spike.glb", {
    rotate: [-Math.PI / 2, 0, 0],
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) (child.material as THREE.MeshStandardMaterial).roughness = 0.5;
      }),
  });
  return { group, tick: (time) => (strand.rotation.y = time * 0.5) };
}

/** 2032 (imagined) · The last Guinea worm: a water pot, the cloth that filters it and a filter straw. */
export function filtreEau(): ExhibitObject {
  const group = new THREE.Group();
  const clay = mat(0xb5683c, 0.85);
  lathe(group, [[0, 0], [0.1, 0], [0.19, 0.08], [0.22, 0.17], [0.19, 0.27], [0.12, 0.33], [0.11, 0.36], [0.135, 0.385]], clay, 0, -0.2, 0, 44);
  hoop(group, 0.215, 0.008, mat(0x8e4a25, 0.85), 0, -0.03, 0);
  hoop(group, 0.19, 0.006, mat(0x8e4a25, 0.85), 0, 0.065, 0);
  // The filter cloth, stretched over the mouth of the pot and tied with a cord.
  const cloth = mat(0xf2ead8, 0.95, 0, { side: THREE.DoubleSide });
  lathe(group, [[0, 0.2], [0.1, 0.197], [0.14, 0.188], [0.15, 0.15], [0.135, 0.11], [0.16, 0.07]], cloth, 0, 0, 0, 36);
  hoop(group, 0.128, 0.006, mat(0x3d6fb4, 0.8), 0, 0.132, 0);
  // Clean water held by the cloth.
  const water = cyl(group, 0.085, 0.085, 0.004, mat(0x6fc2ff, 0.1, 0, { transparent: true, opacity: 0.75 }), 0, 0.2, 0, 32);
  // A pipe filter, worn on a cord: drink through it and the water is safe.
  const pipe = put(group, new THREE.Group(), 0.26, -0.06, 0.06);
  pipe.rotation.z = 0.5;
  cyl(pipe, 0.014, 0.014, 0.24, mat(0x2f7dd1, 0.5), 0, 0, 0, 16);
  cyl(pipe, 0.016, 0.016, 0.02, steel(), 0, -0.115, 0, 16);
  cyl(pipe, 0.011, 0.014, 0.03, white(), 0, 0.132, 0, 16);
  tube(group, [V(0.31, 0.04, 0.06), V(0.3, 0.14, 0.02), V(0.2, 0.2, 0.0), V(0.13, 0.14, 0.05)], 0.003, mat(0xe9d9b0, 0.9));
  return { group, tick: (time) => (water.scale.y = 1 + 0.4 * Math.sin(time * 1.6)) };
}

/** 2040 (imagined) · Gene editing as routine care: sickle-shaped blood cells give way to round ones. */
export function globules(): ExhibitObject {
  const group = new THREE.Group();
  const healthy = mat(0xc8322e, 0.45, 0.05);
  // A red blood cell is a disc, thinner in the middle.
  const profile: [number, number][] = [[0, 0.012], [0.02, 0.013], [0.045, 0.024], [0.062, 0.027], [0.072, 0.018], [0.075, 0], [0.072, -0.018], [0.062, -0.027], [0.045, -0.024], [0.02, -0.013], [0, -0.012]];
  const cells: THREE.Mesh[] = [];
  for (const [x, y, z, rx, rz] of [[0.02, 0.17, 0.0, 0.5, 0.3], [0.17, 0.04, 0.05, 1.2, 0.4], [-0.04, 0.0, 0.12, 0.2, 1.1], [0.12, -0.16, -0.04, 0.9, -0.5], [-0.02, -0.13, -0.12, -0.6, 0.2]] as const) {
    const cell = lathe(group, profile, healthy, x, y, z, 28);
    cell.rotation.set(rx, 0, rz);
    cells.push(cell);
  }
  // The sickled cells: stiff crescents, drawn paler because they are on their way out.
  const sickle = mat(0x8e3a44, 0.6);
  for (const [x, y, z, r] of [[-0.19, 0.11, 0.0, 0.4], [-0.21, -0.1, 0.05, 2.2]] as const) {
    const crescent = part(group, new THREE.TorusGeometry(0.075, 0.02, 10, 28, Math.PI * 1.05), sickle, x, y, z);
    crescent.scale.set(1, 1, 0.5);
    crescent.rotation.set(0.5, 0.4, r);
  }
  // The corrected gene.
  const strand = dna(group, 0.022, 0.2, 2);
  strand.position.set(-0.08, 0.02, -0.02);
  strand.rotation.z = 0.5;
  // The molecule at fault: sickle haemoglobin. A rough shape first, then the real structure (2HBS).
  const molecule = put(group, new THREE.Group(), 0.2, 0.2, -0.1);
  part(molecule, lumpy(0.085, (d) => 1 + 0.22 * noise(d, 2.2, 5)), mat(0xd9a3a8, 0.6));
  real(molecule, "sante-f2/hbs.glb", {
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) Object.assign(child.material as THREE.MeshStandardMaterial, { roughness: 0.5, metalness: 0.05 });
      }),
  });
  return { group, tick: (time) => cells.forEach((cell, i) => (cell.rotation.y = time * 0.4 + i)) };
}
