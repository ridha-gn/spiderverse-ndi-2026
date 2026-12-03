// Marks painted with an ink that only glows under ultraviolet light: the
// footprints, handprints and arrows of the hidden passage (where they are is
// in passage.ts). Under the white beam, or in the dark, there is nothing to
// see. In the violet beam each mark glows, brighter when the lamp is close
// and points straight at it, and only where the cone of the beam really falls:
// the brightness is worked out for every pixel from where the lens is and
// where it points, so nothing is shown by the interface.

import * as THREE from "three";
import type { Clue, ClueKind } from "./passage";
import { fluorescentAtlas } from "./textures";

/**
 * Where the ultraviolet beam is, shared by the flashlight (which writes it every frame) and every
 * fluorescent mark (which reads it). Level 0 = no ultraviolet light at all.
 */
export const UV_BEAM = {
  uLens: { value: new THREE.Vector3() },
  uAxis: { value: new THREE.Vector3(0, 0, -1) },
  uCos: { value: Math.cos(0.5) },
  uLevel: { value: 0 },
};

/** Where each drawing is in the atlas: [column, row] from the top left. */
const CELLS: Record<ClueKind, [number, number]> = { foot: [0, 0], hand: [1, 0], arrow: [0, 1], seal: [1, 1] };

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uLens;
  uniform vec3 uAxis;
  uniform float uCos;
  uniform float uLevel;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    float ink = texture2D(uAtlas, vUv).a;
    vec3 to = vWorld - uLens;
    float distance = length(to);
    vec3 ray = to / distance;
    // Inside the cone only, with a soft rim; outside it the ink receives nothing and gives nothing back.
    float cone = smoothstep(uCos - 0.02, mix(uCos, 1.0, 0.4), dot(ray, uAxis));
    // Lit face on, a mark glows more than when the beam grazes it; from behind, not at all.
    float facing = clamp(dot(vNormal, -ray), 0.0, 1.0);
    float falloff = 1.0 / (1.0 + 0.04 * distance * distance);
    float glow = ink * cone * (0.3 + 0.7 * facing) * step(0.001, facing) * falloff * uLevel;
    if (glow < 0.003) discard;
    // A cold green, whiter where the ink is thick and the light strong: how fluorescent paint answers.
    vec3 colour = mix(vec3(0.22, 0.95, 0.62), vec3(0.75, 1.0, 0.9), clamp(glow * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(colour * min(glow * 1.6, 1.15), 1.0);
  }
`;

/** One mesh for every mark: a small square for each, just off its floor or wall. */
export function buildFluorescentMarks(clues: readonly Clue[]): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const normal = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const corner = new THREE.Vector3();
  for (const clue of clues) {
    normal.set(clue.normal.x, clue.normal.y, clue.normal.z).normalize();
    up.set(clue.up.x, clue.up.y, clue.up.z);
    up.addScaledVector(normal, -up.dot(normal)).normalize();
    right.crossVectors(up, normal);
    centre.set(clue.at.x, clue.at.y, clue.at.z);
    const [column, row] = CELLS[clue.kind];
    // The canvas is drawn top down; texture coordinates go up.
    const u0 = column * 0.5 + 0.004;
    const u1 = column * 0.5 + 0.496;
    const v0 = 1 - row * 0.5 - 0.496;
    const v1 = 1 - row * 0.5 - 0.004;
    const [ua, ub] = clue.mirror ? [u1, u0] : [u0, u1];
    const base = positions.length / 3;
    const half = clue.size / 2;
    for (const [sx, sy, u, v] of [
      [-1, -1, ua, v0],
      [1, -1, ub, v0],
      [1, 1, ub, v1],
      [-1, 1, ua, v1],
    ] as const) {
      corner.copy(centre).addScaledVector(right, sx * half).addScaledVector(up, sy * half);
      positions.push(corner.x, corner.y, corner.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(u, v);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: fluorescentAtlas() }, ...UV_BEAM },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  return mesh;
}
