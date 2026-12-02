// Small modelling kit shared by every exhibit model: materials, primitives
// placed in one call, tubes along curves, lumpy organic shapes, instancing.
// Units are arbitrary: each finished model is scaled to fit its display case.

import * as THREE from "three";

export type ExhibitObject = {
  group: THREE.Group;
  /** Optional animation, called every frame with the time in seconds. */
  tick?: (time: number) => void;
};

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;

export const mat = (color: number, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const glow = (color: number, intensity = 1.6) => mat(color, 0.5, 0, { emissive: color, emissiveIntensity: intensity });

export const glass = (color = 0xffffff, opacity = 0.2) =>
  mat(color, 0.05, 0, { transparent: true, opacity, depthWrite: false, envMapIntensity: 2 });

export const gold = () => mat(0xe2b24a, 0.26, 1);
export const steel = () => mat(0xc4c8d0, 0.3, 0.9);
export const white = () => mat(0xf0f0ec, 0.42, 0.1);
export const dark = () => mat(0x23252f, 0.6, 0.5);
export const black = () => mat(0x0c0d12, 0.5, 0.3);

export function put<T extends THREE.Object3D>(parent: THREE.Object3D, child: T, x = 0, y = 0, z = 0): T {
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

export function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  return put(parent, m, x, y, z);
}

export const box = (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) =>
  part(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);

export const cyl = (p: THREE.Object3D, top: number, bottom: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) =>
  part(p, new THREE.CylinderGeometry(top, bottom, h, seg), m, x, y, z);

export const ball = (p: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) =>
  part(p, new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), m, x, y, z);

/** A torus lying flat (its hole points up) unless rotated afterwards. */
export function hoop(p: THREE.Object3D, radius: number, thickness: number, m: THREE.Material, x = 0, y = 0, z = 0, arc = TAU) {
  const mesh = part(p, new THREE.TorusGeometry(radius, thickness, 10, 64, arc), m, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** A straight rod between two points. */
export function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number, m: THREE.Material, seg = 8) {
  const length = a.distanceTo(b);
  const mesh = part(p, new THREE.CylinderGeometry(radius, radius, length, seg), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

/** A smooth tube through a list of points. */
export function tube(p: THREE.Object3D, points: THREE.Vector3[], radius: number, m: THREE.Material, closed = false, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points, closed);
  return part(p, new THREE.TubeGeometry(curve, Math.max(16, points.length * 6), radius, radial, closed), m);
}

/** A shape turned on a lathe: profile is a list of [radius, height]. */
export function lathe(p: THREE.Object3D, profile: [number, number][], m: THREE.Material, x = 0, y = 0, z = 0, seg = 40) {
  return part(p, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, x, y, z);
}

/** A flat outline given as [x, y] points, extruded to a thickness (centred on z). */
export function slab(p: THREE.Object3D, outline: [number, number][], depth: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const shape = new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(px, py)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  return part(p, geometry, m, x, y, z);
}

/** Many copies of one shape in a single draw call. */
export function copies(
  p: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  place: (index: number, o: THREE.Object3D) => void,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    place(i, o);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  p.add(mesh);
  return mesh;
}

/** Calls `fn` for `count` angles spread evenly around a circle. */
export function around(count: number, fn: (angle: number, index: number) => void, offset = 0) {
  for (let i = 0; i < count; i += 1) fn(offset + (i / count) * TAU, i);
}

/** Smooth pseudo-noise between about -1 and 1 (sums of sines: cheap and repeatable). */
export function noise(v: THREE.Vector3, frequency = 1, seed = 0) {
  const x = v.x * frequency + seed * 1.7;
  const y = v.y * frequency + seed * 2.3;
  const z = v.z * frequency + seed * 3.1;
  return (
    (Math.sin(x * 1.3 + y * 2.1) * Math.cos(z * 1.7 - x * 0.6) +
      0.5 * Math.sin(y * 3.7 + z * 2.9 + 1.3) * Math.cos(x * 4.1 - y * 1.1) +
      0.25 * Math.sin(x * 7.3 - z * 6.1 + y * 5.3)) /
    1.75
  );
}

/**
 * A sphere whose radius changes with direction (`shape` returns a factor
 * around 1). Normals are recomputed from the surface itself, so the result
 * is smooth and has no seam: this is what makes a rock look like a rock
 * instead of a faceted ball.
 */
export function lumpy(radius: number, shape: (direction: THREE.Vector3) => number, segments = 56) {
  const geometry = new THREE.SphereGeometry(1, segments, Math.round(segments / 2));
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const d = V();
  const t1 = V();
  const t2 = V();
  const a = V();
  const b = V();
  const c = V();
  const probe = V();
  const surface = (direction: THREE.Vector3, out: THREE.Vector3) => {
    out.copy(direction).normalize();
    return out.multiplyScalar(radius * shape(out));
  };
  const e = 0.012;
  for (let i = 0; i < position.count; i += 1) {
    d.fromBufferAttribute(position, i).normalize();
    t1.set(0, 1, 0);
    if (Math.abs(d.y) > 0.9) t1.set(1, 0, 0);
    t1.cross(d).normalize();
    t2.copy(d).cross(t1).normalize();
    surface(d, a);
    surface(probe.copy(d).addScaledVector(t1, e), b);
    surface(probe.copy(d).addScaledVector(t2, e), c);
    b.sub(a);
    c.sub(a);
    b.cross(c).normalize();
    if (b.dot(d) < 0) b.negate();
    position.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(i, b.x, b.y, b.z);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Points of a helix around the y axis. */
export function helix(radius: number, height: number, turns: number, phase = 0, steps = 80) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const angle = phase + t * turns * TAU;
    return V(Math.cos(angle) * radius, (t - 0.5) * height, Math.sin(angle) * radius);
  });
}

/**
 * A DNA double helix standing on the y axis: two backbones and coloured base
 * pairs. Used by several exhibits (CRISPR, gene therapy, DNA storage).
 */
export function dna(parent: THREE.Object3D, radius: number, height: number, turns: number, colors: [number, number] = [0x6ea8ff, 0xff8f6b]) {
  const group = put(parent, new THREE.Group());
  const steps = Math.round(turns * 10);
  tube(group, helix(radius, height, turns, 0), radius * 0.13, mat(colors[0], 0.35, 0.1));
  tube(group, helix(radius, height, turns, Math.PI), radius * 0.13, mat(colors[1], 0.35, 0.1));
  const pairs = [mat(0xf2d16b, 0.5), mat(0x7bd389, 0.5), mat(0xe86a92, 0.5), mat(0x9bb7ff, 0.5)];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * turns * TAU;
    const y = (t - 0.5) * height;
    const a = V(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const b = V(-Math.cos(angle) * radius, y, -Math.sin(angle) * radius);
    const middle = a.clone().lerp(b, 0.5);
    rod(group, a, middle, radius * 0.07, pairs[i % 4], 6);
    rod(group, middle, b, radius * 0.07, pairs[(i + 2) % 4], 6);
  }
  return group;
}
