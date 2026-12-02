// Turns three downloaded files into the light .glb files shipped in public/models/.
// It records exactly what we changed in each third-party asset (see the LICENSE.txt beside each file).
//
//   node scripts/prepare-3d-assets.mjs <folder with the downloads> [public/models]
//
// Expected in the downloads folder:
//   comet67p/67P.stl                          comet shape, Wikimedia Commons (ESA/Rosetta/NAVCAM)
//   polio/polio.glb                           poliovirus capsid, NIH 3D 3DPX-002406
//   alphafold/AF-P69905-F1-model_v6.pdb       haemoglobin alpha, AlphaFold DB
//
// No dependency beyond three (already in the project). The files are read as data only.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as THREE from "three";

const [, , rawDir, outDir = "public/models"] = process.argv;
if (!rawDir) {
  console.error("Usage: node scripts/prepare-3d-assets.mjs <downloads folder> [public/models]");
  process.exit(1);
}

/** Binary STL: a list of triangles, three corners each, no shared vertices. */
function readStl(path) {
  const data = readFileSync(path);
  const count = data.readUInt32LE(80);
  const positions = new Float32Array(count * 9);
  for (let t = 0; t < count; t += 1) {
    for (let k = 0; k < 9; k += 1) positions[t * 9 + k] = data.readFloatLE(84 + t * 50 + 12 + k * 4);
  }
  return { positions, colours: null, indices: null };
}

/** First mesh of an uncompressed .glb: positions, vertex colours (if any) and triangles. */
function readGlb(path) {
  const data = readFileSync(path);
  const jsonLength = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString("utf8"));
  const bin = data.subarray(20 + jsonLength + 8);
  const read = (index) => {
    const accessor = json.accessors[index];
    const view = json.bufferViews[accessor.bufferView];
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
    const [bytes, get, max] = {
      5121: [1, (o) => bin.readUInt8(o), 255],
      5123: [2, (o) => bin.readUInt16LE(o), 65535],
      5125: [4, (o) => bin.readUInt32LE(o), 1],
      5126: [4, (o) => bin.readFloatLE(o), 1],
    }[accessor.componentType];
    const stride = view.byteStride ?? bytes * width;
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const out = new Float64Array(accessor.count * width);
    for (let i = 0; i < accessor.count; i += 1) {
      for (let k = 0; k < width; k += 1) {
        const value = get(start + i * stride + k * bytes);
        out[i * width + k] = accessor.normalized ? value / max : value;
      }
    }
    return { values: out, width };
  };
  const primitive = json.meshes[0].primitives[0];
  const colour = primitive.attributes.COLOR_0 === undefined ? null : read(primitive.attributes.COLOR_0);
  return {
    positions: Float32Array.from(read(primitive.attributes.POSITION).values),
    colours: colour && { values: colour.values, width: colour.width },
    indices: Uint32Array.from(read(primitive.indices).values),
  };
}

/**
 * Merges every vertex that falls in the same cube of side `cell` (their average position and colour),
 * then drops the triangles that collapsed. A tiny cell only welds identical corners; a larger one
 * simplifies the mesh.
 */
function cluster({ positions, colours, indices }, cell) {
  const count = positions.length / 3;
  const min = [Infinity, Infinity, Infinity];
  for (let i = 0; i < positions.length; i += 1) min[i % 3] = Math.min(min[i % 3], positions[i]);
  const cells = new Map();
  const sums = [];
  const remap = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) {
    const x = Math.floor((positions[i * 3] - min[0]) / cell);
    const y = Math.floor((positions[i * 3 + 1] - min[1]) / cell);
    const z = Math.floor((positions[i * 3 + 2] - min[2]) / cell);
    const key = x + y * 131072 + z * 131072 * 131072;
    let id = cells.get(key);
    if (id === undefined) {
      id = sums.length;
      cells.set(key, id);
      sums.push([0, 0, 0, 0, 0, 0, 0]);
    }
    const sum = sums[id];
    sum[0] += positions[i * 3];
    sum[1] += positions[i * 3 + 1];
    sum[2] += positions[i * 3 + 2];
    if (colours) for (let k = 0; k < 3; k += 1) sum[3 + k] += colours.values[i * colours.width + k];
    sum[6] += 1;
    remap[i] = id;
  }
  const outPositions = new Float32Array(sums.length * 3);
  const outColours = colours ? new Uint8Array(sums.length * 4) : null;
  sums.forEach((sum, id) => {
    for (let k = 0; k < 3; k += 1) outPositions[id * 3 + k] = sum[k] / sum[6];
    if (outColours) {
      for (let k = 0; k < 3; k += 1) outColours[id * 4 + k] = Math.round(Math.min(1, sum[3 + k] / sum[6]) * 255);
      outColours[id * 4 + 3] = 255;
    }
  });
  const triangles = [];
  const seen = new Set();
  const corners = indices ? indices.length : count;
  for (let t = 0; t < corners; t += 3) {
    const a = remap[indices ? indices[t] : t];
    const b = remap[indices ? indices[t + 1] : t + 1];
    const c = remap[indices ? indices[t + 2] : t + 2];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((p, q) => p - q).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    triangles.push(a, b, c);
  }
  return { positions: outPositions, colours: outColours, indices: Uint32Array.from(triangles), normals: null };
}

/** Finds the cell size that leaves about `target` triangles. */
function simplify(mesh, target) {
  let low = 0.01;
  let high = 50;
  let best = null;
  for (let step = 0; step < 18; step += 1) {
    const cell = Math.sqrt(low * high);
    best = cluster(mesh, cell);
    if (best.indices.length / 3 > target) low = cell;
    else high = cell;
  }
  return best;
}

/** A minimal binary glTF: one mesh, positions, optional normals and vertex colours. */
function writeGlb(path, { positions, normals, colours, indices }, copyright) {
  const vertexCount = positions.length / 3;
  const short = vertexCount <= 65535;
  const parts = [];
  const views = [];
  let offset = 0;
  const push = (array, target) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    parts.push(padded);
    offset += padded.length;
    return views.length - 1;
  };
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    min[i % 3] = Math.min(min[i % 3], positions[i]);
    max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  const accessors = [
    { bufferView: push(short ? Uint16Array.from(indices) : indices, 34963), componentType: short ? 5123 : 5125, count: indices.length, type: "SCALAR" },
    { bufferView: push(positions, 34962), componentType: 5126, count: vertexCount, type: "VEC3", min, max },
  ];
  const attributes = { POSITION: 1 };
  if (normals) {
    attributes.NORMAL = accessors.length;
    accessors.push({ bufferView: push(normals, 34962), componentType: 5126, count: vertexCount, type: "VEC3" });
  }
  if (colours) {
    attributes.COLOR_0 = accessors.length;
    accessors.push({ bufferView: push(colours, 34962), componentType: 5121, normalized: true, count: vertexCount, type: "VEC4" });
  }
  const json = {
    asset: { version: "2.0", generator: "scripts/prepare-3d-assets.mjs", copyright },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes, indices: 0, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.7 } }],
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  let text = Buffer.from(JSON.stringify(json), "utf8");
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + text.length + 8 + offset, 8);
  const chunk = (length, type) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(length, 0);
    head.writeUInt32LE(type, 4);
    return head;
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([header, chunk(text.length, 0x4e4f534a), text, chunk(offset, 0x004e4942), ...parts]));
  console.log(`${path}: ${vertexCount} vertices, ${indices.length / 3} triangles`);
}

/** The backbone of a protein as a tube through its alpha carbons, coloured by AlphaFold's confidence (pLDDT). */
function backbone(path) {
  const atoms = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("ATOM") && line.slice(12, 16).trim() === "CA")
    .map((line) => ({
      point: new THREE.Vector3(Number(line.slice(30, 38)), Number(line.slice(38, 46)), Number(line.slice(46, 54))),
      confidence: Number(line.slice(60, 66)),
    }));
  const curve = new THREE.CatmullRomCurve3(atoms.map((atom) => atom.point), false, "centripetal");
  const rings = atoms.length * 6;
  const radial = 8;
  const geometry = new THREE.TubeGeometry(curve, rings, 0.55, radial, false);
  // AlphaFold's own colour code: very high, confident, low, very low.
  const shade = (confidence) => new THREE.Color(confidence > 90 ? 0x0053d6 : confidence > 70 ? 0x65cbf3 : confidence > 50 ? 0xffdb13 : 0xff7d45);
  const count = geometry.attributes.position.count;
  const colours = new Uint8Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const ring = Math.floor(i / (radial + 1));
    const atom = atoms[Math.round((ring / rings) * (atoms.length - 1))];
    const colour = shade(atom.confidence); // THREE.Color holds linear values, as glTF expects
    colours.set([Math.round(colour.r * 255), Math.round(colour.g * 255), Math.round(colour.b * 255), 255], i * 4);
  }
  return {
    positions: geometry.attributes.position.array,
    normals: geometry.attributes.normal.array,
    colours,
    indices: Uint32Array.from(geometry.index.array),
  };
}

// Comet 67P: only weld the corners that the STL repeats. The shape itself is untouched.
writeGlb(
  join(outDir, "espace-01", "67p.glb"),
  cluster(readStl(join(rawDir, "comet67p", "67P.stl")), 1e-5),
  "ESA/Rosetta/NAVCAM, CC BY-SA 3.0 IGO. Converted from STL, vertices welded.",
);

// Poliovirus: 443,000 triangles is far too heavy for a phone. Simplified to about 80,000.
writeGlb(
  join(outDir, "sante-02", "poliovirus.glb"),
  simplify(readGlb(join(rawDir, "polio", "polio.glb")), 80000),
  "NIH 3D 3DPX-002406 (PDB 2PLV), public domain. Simplified by vertex clustering.",
);

// AlphaFold's prediction for haemoglobin alpha, drawn as a backbone tube.
writeGlb(
  join(outDir, "numerique-05", "af-p69905.glb"),
  backbone(join(rawDir, "alphafold", "AF-P69905-F1-model_v6.pdb")),
  "AlphaFold Protein Structure Database (Google DeepMind, EMBL-EBI), AF-P69905-F1, CC BY 4.0. Backbone tube built from the alpha carbons.",
);
