// Nova, the AI croupier of the casino room (casino-room.ts), as a hologram of light: a young man in a three-piece
// suit, short curly hair, gold circuit lines running over the suit, an « IA GUIDE » badge on the chest, one hand
// held out palm up with two chips and a card floating above it, standing on a ring of light. Built from simple
// shapes and one small shader (light on the edges, faint scan lines): no model file, no photo.

import * as THREE from "three";
import { glowTexture, labelTexture } from "./textures";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

const rand = (i: number) => {
  const x = Math.sin(i * 91.345 + 7.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Light that gathers on the edges, as on a hologram, with faint scan lines moving up. */
function holoMaterial(time: { value: number }, base: number, rim: number, opacity: number, additive = true) {
  return new THREE.ShaderMaterial({
    uniforms: { time, base: { value: new THREE.Color(base) }, rim: { value: new THREE.Color(rim) }, opacity: { value: opacity } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vY;
      void main() {
        vec4 local = vec4(position, 1.0);
        vec3 bent = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          bent = mat3(instanceMatrix) * bent;
        #endif
        vec4 world = modelMatrix * local;
        vec4 mv = viewMatrix * world;
        vNormal = normalize(normalMatrix * bent);
        vView = normalize(-mv.xyz);
        vY = world.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 base;
      uniform vec3 rim;
      uniform float opacity;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vY;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        float scan = 0.88 + 0.12 * sin(vY * 160.0 - time * 3.0);
        vec3 colour = mix(base, rim, edge);
        gl_FragColor = vec4(colour, clamp((opacity + edge * 0.85) * scan, 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export type Nova = {
  group: THREE.Group;
  /** `moving`: 0 standing, 1 walking at full pace (a step's bob and a slight lean). */
  tick(time: number, dt: number, moving?: number): void;
};

/** Nova standing at the origin, facing +z, about 1.8 m tall. */
export function buildNova(reducedMotion: boolean, highQuality: boolean): Nova {
  const time = { value: 0 };
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const suit = holoMaterial(time, 0x6f7fe8, 0xa5f3fc, 0.2);
  const vest = holoMaterial(time, 0x7c5ce0, 0xc4b5fd, 0.24);
  const shirt = holoMaterial(time, 0xc8ecff, 0xffffff, 0.42);
  const skin = holoMaterial(time, 0x8fd3f5, 0xe0f7ff, 0.34);
  const hair = holoMaterial(time, 0x3a4796, 0x8be9fd, 0.62, false);
  const features = new THREE.MeshBasicMaterial({ color: 0x1b2450, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const gold = new THREE.LineBasicMaterial({ color: 0xf5d27a, transparent: true, opacity: 0.95, toneMapped: false });
  const cyanLine = new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.8, toneMapped: false });
  const goldDot = new THREE.MeshBasicMaterial({ color: 0xf5d27a, toneMapped: false });

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, at: THREE.Vector3, scale?: THREE.Vector3, order = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.copy(at);
    if (scale) m.scale.copy(scale);
    m.renderOrder = order;
    body.add(m);
    return m;
  };
  /** A rounded limb from `a` to `b`. */
  const limb = (a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material) => {
    const d = b.clone().sub(a);
    const m = add(new THREE.CapsuleGeometry(radius, Math.max(0.01, d.length() - radius), 6, 16), material, a.clone().add(b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    return m;
  };
  /** Lines through the points given, as pairs for LineSegments. */
  const path = (points: [number, number, number][], out: number[]) => {
    for (let i = 0; i < points.length - 1; i += 1) out.push(...points[i], ...points[i + 1]);
  };
  const mirror = (points: [number, number, number][]) => points.map(([x, y, z]) => [-x, y, z] as [number, number, number]);

  // ---- Legs, shoes, the suit ------------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    limb(V(side * 0.088, 0.9, 0), V(side * 0.095, 0.12, 0.01), 0.058, suit);
    add(new THREE.SphereGeometry(1, 20, 12), suit, V(side * 0.1, 0.06, 0.05), V(0.055, 0.045, 0.12));
  }
  // The jacket: chest and waist, its skirt down to the hips, the shoulders.
  add(new THREE.CylinderGeometry(0.19, 0.165, 0.5, 32, 1, true), suit, V(0, 1.22, 0), V(1, 1, 0.64));
  add(new THREE.CylinderGeometry(0.165, 0.185, 0.24, 32, 1, true), suit, V(0, 0.86, 0), V(1, 1, 0.68));
  add(new THREE.CapsuleGeometry(0.052, 0.27, 6, 16), suit, V(0, 1.43, 0), V(1, 0.8, 0.85)).rotation.z = Math.PI / 2;
  // In the jacket's opening: the vest, the shirt, the tie.
  const front = (points: [number, number][], z: number, material: THREE.Material, order: number) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    add(new THREE.ShapeGeometry(shape), material, V(0, 0, z), undefined, order);
  };
  front([[-0.115, 1.46], [0.115, 1.46], [0.035, 1.0], [-0.035, 1.0]], 0.127, vest, 1);
  front([[-0.06, 1.47], [0.06, 1.47], [0, 1.3]], 0.129, shirt, 2);
  front([[-0.016, 1.455], [0.016, 1.455], [0.022, 1.36], [0, 1.33], [-0.022, 1.36]], 0.131, vest, 3);
  for (const y of [1.27, 1.19, 1.11, 1.04]) add(new THREE.SphereGeometry(0.008, 8, 6), goldDot, V(0, y, 0.133), undefined, 4);
  // The badge on the chest.
  const badge = add(
    new THREE.PlaneGeometry(0.13, 0.0325),
    new THREE.MeshBasicMaterial({ map: labelTexture("IA GUIDE", "#f5d27a"), transparent: true, toneMapped: false, depthWrite: false }),
    V(0.1, 1.36, 0.133),
    undefined,
    5,
  );
  badge.rotation.y = 0.25;

  // ---- Arms: the right one held out palm up, the left one along the body ---------------------------------
  const rightShoulder = V(-0.2, 1.42, 0);
  const rightElbow = V(-0.26, 1.13, 0.06);
  const rightWrist = V(-0.33, 1.07, 0.3);
  limb(rightShoulder, rightElbow, 0.046, suit);
  limb(rightElbow, rightWrist, 0.041, suit);
  add(new THREE.SphereGeometry(1, 16, 10), skin, V(-0.34, 1.065, 0.36), V(0.05, 0.016, 0.075));
  limb(V(-0.31, 1.07, 0.39), V(-0.3, 1.075, 0.43), 0.009, skin); // fingers, spread a little
  limb(V(-0.34, 1.07, 0.39), V(-0.345, 1.075, 0.44), 0.009, skin);
  limb(V(-0.37, 1.07, 0.39), V(-0.385, 1.075, 0.43), 0.009, skin);
  limb(V(-0.3, 1.07, 0.34), V(-0.27, 1.08, 0.37), 0.01, skin); // thumb
  const leftShoulder = V(0.2, 1.42, 0);
  const leftElbow = V(0.23, 1.13, -0.01);
  const leftWrist = V(0.235, 0.87, 0.02);
  limb(leftShoulder, leftElbow, 0.046, suit);
  limb(leftElbow, leftWrist, 0.041, suit);
  add(new THREE.SphereGeometry(1, 16, 10), skin, V(0.238, 0.81, 0.025), V(0.033, 0.075, 0.045));

  // ---- Neck, head, hair, face -------------------------------------------------------------------------------
  add(new THREE.CylinderGeometry(0.043, 0.048, 0.12, 16), skin, V(0, 1.54, 0.005));
  // The collar of the shirt.
  for (const side of [-1, 1]) {
    const collar = add(new THREE.BoxGeometry(0.05, 0.03, 0.01), shirt, V(side * 0.03, 1.48, 0.09), undefined, 2);
    collar.rotation.set(-0.4, 0, side * 0.5);
  }
  const head = V(0, 1.7, 0.01);
  const R = V(0.088, 0.118, 0.1);
  add(new THREE.SphereGeometry(1, 32, 24), skin, head, R);
  // Inside the head, depth only: the curls at the back do not show through the face.
  add(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ colorWrite: false }), head, R.clone().multiplyScalar(0.95), -1);
  for (const side of [-1, 1]) add(new THREE.SphereGeometry(1, 12, 8), skin, V(side * 0.088, 1.69, 0.0), V(0.014, 0.026, 0.018));
  // Short dark curls, fuller on top, leaving the forehead clear.
  const curls: THREE.Vector3[] = [];
  for (let i = 0; curls.length < 130 && i < 900; i += 1) {
    const phi = Math.acos(1 - rand(i) * 1.2); // from the top down to above the ears
    const theta = rand(i + 500) * Math.PI * 2;
    const nx = Math.sin(phi) * Math.cos(theta);
    const nz = Math.sin(phi) * Math.sin(theta);
    const ny = Math.cos(phi);
    if (nz > 0.15 && ny < 0.78) continue; // the forehead and the face
    if (Math.abs(nx) > 0.7 && ny < 0.45) continue; // the ears and the temples
    const lift = ny > 0.7 ? 0.016 : 0.004;
    curls.push(V(head.x + nx * (R.x + 0.004), head.y + ny * (R.y - 0.004) + lift, head.z + nz * (R.z + 0.002) - 0.006));
  }
  const curl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), hair, curls.length);
  const o = new THREE.Object3D();
  curls.forEach((p, i) => {
    o.position.copy(p);
    o.scale.setScalar(0.016 + rand(i + 900) * 0.008);
    o.updateMatrix();
    curl.setMatrixAt(i, o.matrix);
  });
  curl.renderOrder = 6;
  body.add(curl);
  // A calm face: brows, eyes, the line of the nose, a slight smile.
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.0085, 10, 8), features, V(side * 0.032, 1.716, 0.101), undefined, 7);
    const brow = add(new THREE.BoxGeometry(0.032, 0.006, 0.004), features, V(side * 0.033, 1.742, 0.099), undefined, 7);
    brow.rotation.z = side * -0.12;
  }
  add(new THREE.BoxGeometry(0.006, 0.034, 0.004), new THREE.MeshBasicMaterial({ color: 0x3b4a8a, transparent: true, opacity: 0.7, depthWrite: false }), V(0.004, 1.69, 0.106), undefined, 7);
  const smile = add(new THREE.TorusGeometry(0.022, 0.0028, 4, 20, Math.PI * 0.55), features, V(0, 1.668, 0.104), undefined, 7);
  smile.rotation.z = Math.PI + Math.PI * 0.225;

  // ---- Gold circuit lines over the suit, and a few cyan ones -------------------------------------------
  const goldLines: number[] = [];
  const cyanLines: number[] = [];
  const lapel: [number, number, number][] = [[-0.13, 1.47, 0.12], [-0.065, 1.3, 0.128], [-0.035, 1.0, 0.128], [-0.16, 0.76, 0.11]];
  path(lapel, goldLines);
  path(mirror(lapel), goldLines);
  path([[-0.17, 0.95, 0.105], [-0.09, 0.95, 0.118]], goldLines); // pocket flaps
  path([[0.09, 0.95, 0.118], [0.17, 0.95, 0.105]], goldLines);
  path([[0.06, 1.33, 0.125], [0.16, 1.33, 0.11]], goldLines); // breast pocket, under the badge
  path([[0.17, 1.42, 0.1], [0.17, 1.2, 0.1], [0.14, 1.15, 0.11], [0.14, 0.98, 0.11]], goldLines);
  path([[-0.17, 1.38, 0.1], [-0.17, 1.24, 0.1], [-0.15, 1.2, 0.108], [-0.15, 1.04, 0.108]], cyanLines);
  for (const side of [-1, 1]) {
    const x = side * 0.1;
    path([[x - side * 0.03, 0.84, 0.06], [x - side * 0.03, 0.55, 0.066], [x, 0.5, 0.068], [x, 0.16, 0.066]], side > 0 ? goldLines : cyanLines);
    path([[x + side * 0.035, 0.8, 0.055], [x + side * 0.035, 0.3, 0.055]], goldLines);
  }
  // Along the sleeves, on their outer side.
  path([[0.245, 1.42, 0.01], [0.275, 1.13, 0.0], [0.28, 0.9, 0.02]], goldLines);
  path([[-0.245, 1.42, 0.02], [-0.305, 1.13, 0.06], [-0.37, 1.08, 0.28]], goldLines);
  const lines = (positions: number[], material: THREE.LineBasicMaterial) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const segments = new THREE.LineSegments(geometry, material);
    segments.renderOrder = 8;
    body.add(segments);
  };
  lines(goldLines, gold);
  lines(cyanLines, cyanLine);

  // ---- Above the open hand: two chips and a card, turning slowly ---------------------------------------
  const palm = V(-0.34, 1.08, 0.37);
  const chipMaterial = holoMaterial(time, 0xffd166, 0xfffbe6, 0.75);
  const floating = [0, 1, 2].map((i) => {
    const thing =
      i < 2
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 24), chipMaterial)
        : new THREE.Mesh(
            new THREE.PlaneGeometry(0.05, 0.075),
            new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
          );
    thing.position.set(palm.x + [-0.05, 0.04, 0.0][i], palm.y + [0.12, 0.2, 0.3][i], palm.z + [0.02, -0.02, 0.0][i]);
    thing.rotation.set(0.9, i, 0.3);
    body.add(thing);
    return { thing, y: thing.position.y };
  });

  // ---- The platform: a dark disc ringed with light, and its glow on the floor ---------------------------
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.04, 48), new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.3, metalness: 0.6 }));
  disc.position.y = 0.02;
  disc.receiveShadow = true;
  group.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.012, 8, 72), new THREE.MeshBasicMaterial({ color: 0x67e8f9, toneMapped: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.045;
  group.add(ring);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({ map: glowTexture("103,232,249"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.046;
  group.add(pool);
  // The column of light it stands in: faint specks rising.
  const SPECKS = highQuality ? 90 : 50;
  const specks = new Float32Array(SPECKS * 3);
  for (let i = 0; i < SPECKS; i += 1) {
    const a = rand(i + 1200) * Math.PI * 2;
    const r = 0.2 + rand(i + 1300) * 0.25;
    specks.set([Math.cos(a) * r, rand(i + 1400) * 2, Math.sin(a) * r], i * 3);
  }
  const speckGeometry = new THREE.BufferGeometry();
  speckGeometry.setAttribute("position", new THREE.BufferAttribute(specks, 3));
  const dust = new THREE.Points(
    speckGeometry,
    new THREE.PointsMaterial({ color: 0x9ef0ff, size: 0.014, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  group.add(dust);
  const light = new THREE.PointLight(0x67e8f9, highQuality ? 4 : 3, 4, 1.8);
  light.position.set(0, 1.3, 0.45);
  group.add(light);

  return {
    group,
    tick(t, dt, moving = 0) {
      time.value = t;
      if (reducedMotion) return;
      body.position.y = Math.sin(t * 1.1) * 0.012 + moving * Math.abs(Math.sin(t * 5.2)) * 0.025;
      body.rotation.x = moving * 0.06;
      floating.forEach(({ thing, y }, i) => {
        thing.position.y = y + Math.sin(t * 1.6 + i * 2) * 0.02;
        thing.rotation.y = t * (0.8 + i * 0.3);
      });
      const p = speckGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SPECKS; i += 1) {
        const y = p.getY(i) + dt * (0.12 + rand(i + 1500) * 0.15);
        p.setY(i, y > 2 ? 0.05 : y);
      }
      p.needsUpdate = true;
    },
  };
}
