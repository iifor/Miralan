// Standard glTF skin / joint tracks. Store the procedural surface finish
// separately from COLOR_0, keeping ordinary viewers useful for modelling.
import { Matrix4 } from 'three';
import { MeshoptEncoder as encoder, MeshoptDecoder as decoder } from 'meshoptimizer';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sat } from './carve.mjs';
await Promise.all([encoder.ready, decoder.ready]);

// Only these face panels use an auxiliary blink channel. The joint in
// the second slot has zero influence on the surface itself.
const eyes = new Set([9, 10, 11, 12, 18, 19, 20, 21, 22, 34, 43, 51, 55]);
const codec = 'EXT_meshopt_compression';
const fmt = new Map([
  [Uint8Array, 5121],
  [Uint16Array, 5123],
  [Uint32Array, 5125],
  [Float32Array, 5126],
]);
const linear = (c) => {
  const x = sat(c / 255);
  return Math.round(65535 * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
};
function alignment(n) {
  return (4 - (n % 4)) % 4;
}

export function save(folder, b, layers, clips) {
  const bestiary=!!b.extras?.inkForm;
  const accessors = [],
    bufferViews = [],
    chunks = [],
    meshes = [],
    materials = [],
    animations = [];
  let used = 0,
    unpacked = 0;
  function add(bytes) {
    const pad = alignment(bytes.length),
      byteOffset = used;
    chunks.push(bytes, Buffer.alloc(pad));
    used += bytes.length + pad;
    return { buffer: 0, byteOffset, byteLength: bytes.length };
  }
  function access(data, n, { range = false, normalized, index = false } = {}) {
    const stride = n * data.BYTES_PER_ELEMENT,
      count = data.length / n;
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const mode = index ? 'INDICES' : 'ATTRIBUTES';
    const packed = bytes.length >= 512 ? encoder.encodeGltfBuffer(bytes, count, stride, mode) : null;
    let view;
    if (packed && packed.length < bytes.length * 0.93) {
      const check = Buffer.alloc(bytes.length);
      decoder.decodeGltfBuffer(check, count, stride, packed, mode, 'NONE');
      if (!check.equals(bytes)) throw Error('Meshopt mismatch');
      unpacked += alignment(unpacked);
      view = {
        buffer: 1,
        byteOffset: unpacked,
        byteLength: bytes.length,
        extensions: { [codec]: { ...add(packed), count, byteStride: stride, mode, filter: 'NONE' } },
      };
      unpacked += bytes.length;
    } else view = add(bytes);
    const a = {
      bufferView: bufferViews.push(view) - 1,
      count,
      normalized,
      componentType: fmt.get(data.constructor),
      type: n === 16 ? 'MAT4' : n === 1 ? 'SCALAR' : 'VEC' + n,
    };
    if (range) {
      a.min = Array(n).fill(Infinity);
      a.max = Array(n).fill(-Infinity);
      data.forEach((v, i) => {
        a.min[i % n] = Math.min(a.min[i % n], v);
        a.max[i % n] = Math.max(a.max[i % n], v);
      });
    }
    if (!data.every(Number.isFinite)) throw Error('Invalid channel');
    return accessors.push(a) - 1;
  }
  const nodes = b.joints.map(({ name, p, parent }) => {
    const children = b.joints.map((k, i) => (k.parent === name ? i : -1)).filter((i) => i !== -1);
    const translation = parent ? p.clone().sub(b.pose.get(parent)) : p;
    return { name, translation: translation.toArray(), children: children.length ? children : undefined };
  });
  nodes[0].extras = b.extras ?? { strideLength: b.stride, turnArc: 0.694 };
  const inverseBindMatrices = access(
    Float32Array.from(b.joints.flatMap((j) => new Matrix4().makeTranslation(j.p).invert().toArray())),
    16,
  );
  const skins = [{ name: b.id + 'Rig', inverseBindMatrices, joints: nodes.map((_, i) => i), skeleton: 0 }];
  const sceneNodes = [0];
  const lookup = new Map(nodes.map(({ name }, i) => [name, i]));
  let triangles = 0;
  for (const [name, g] of Object.entries(layers)) {
    if (!g.tri.length) continue;
    g.normalise();
    const bones = [],
      weights = [];
    for (const [i, v] of g.skin.entries()) {
      const parts = Object.entries(typeof v === 'string' ? { [v]: 1 } : v)
        .filter(([, w]) => w > 0.0001)
        .sort((a, b) => b[1] - a[1] || lookup.get(a[0]) - lookup.get(b[0]))
        .slice(0, 4);
      if (!parts.length || parts.some(([n]) => !lookup.has(n)))
        throw Error('Invalid weight ' + JSON.stringify(v));
      let amount = 0;
      const total = parts.reduce((sum, [, w]) => sum + w, 0);
      for (let k = 0; k < 4; k++) {
        const slot=g.finish[i][0];
        const lid=bestiary ? slot>=71 && slot<=74 : eyes.has(slot);
        const joint = parts[k]?.[0] ?? (k === 1 && lid ? 'Lids' : 'Body');
        let weight = 0;
        if (k < parts.length) {
          weight =
            k === parts.length - 1
              ? 255 - amount
              : Math.min(255 - amount, Math.round((parts[k][1] / total) * 255));
          amount += weight;
        }
        const id = lookup.get(joint);
        if (id === undefined || id > 255) throw Error('Invalid joint ' + joint);
        bones.push(weight === 0 && joint !== 'Lids' ? 0 : id);
        weights.push(weight);
      }
    }
    const vectors = (p, m) =>
      Float32Array.from(p.flatMap((v) => v.toArray().map((x) => Math.round(x * m) / m)));
    const attributes = {
      POSITION: access(vectors(g.p, 32768), 3, { range: true }),
      NORMAL: access(vectors(g.normals, 4096), 3),
      COLOR_0: access(Uint16Array.from(g.color.flatMap((c) => [...c.map(linear), 65535])), 4, {
        normalized: true,
      }),
      TEXCOORD_0: access(
        Float32Array.from(g.uv.flat(), (v) => Math.round(v * 16384) / 16384),
        2,
      ),
      _HIDE: access(Float32Array.from(g.finish.flat()), 2),
      JOINTS_0: access(Uint8Array.from(bones), 4),
      WEIGHTS_0: access(Uint8Array.from(weights), 4, { normalized: true }),
    };
    const indices = access(g.p.length < 65536 ? Uint16Array.from(g.tri) : Uint32Array.from(g.tri), 1, {
      index: true,
    });
    triangles += g.tri.length / 3;
    const material =
      materials.push({ name, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.76 } }) - 1;
    const mesh = meshes.push({ name, primitives: [{ attributes, indices, material }] }) - 1;
    sceneNodes.push(nodes.push({ name: bestiary ? b.id : b.id + name, mesh, skin: 0 }) - 1);
  }
  for (const clip of clips) {
    const channels = [],
      samplers = [],
      times = new Map();
    for (const { joint, path, keys } of clip.tracks) {
      const key = keys.map((k) => k[0]).join(',');
      if (!times.has(key))
        times.set(
          key,
          access(
            Float32Array.from(keys, (k) => k[0]),
            1,
            { range: true },
          ),
        );
      // The game's motion catalogue reads JSON without decoding the
      // buffers. Preserve its original seconds when they round to exactly
      // the same FLOAT endpoint as the actual keyframe.
      if (clip.seconds != null) {
        const input=accessors[times.get(key)];
        if(Math.fround(clip.seconds)!==Math.fround(input.max[0]))throw Error('Mismatched clip length '+clip.name);
        input.max[0]=clip.seconds;
      }
      const output = access(Float32Array.from(keys.flatMap((k) => k[1])), path === 'rotation' ? 4 : 3);
      const sampler = samplers.push({ input: times.get(key), output, interpolation: 'LINEAR' }) - 1;
      channels.push({ sampler, target: { node: lookup.get(joint), path } });
    }
    animations.push({ name: bestiary ? clip.name : 'AnimalArmature|' + clip.name, channels, samplers });
  }
  const json = {
    asset: { version: '2.0', generator: bestiary ? 'Miralan · ink beasts' : 'Miralan · wildlife' },
    scene: 0,
    scenes: [{ name: b.id, nodes: sceneNodes }],
    nodes,
    skins,
    meshes,
    materials,
    animations,
    accessors,
    bufferViews,
    extensionsUsed: [codec],
    extensionsRequired: [codec],
    buffers: [{ byteLength: used }, { byteLength: unpacked, extensions: { [codec]: { fallback: true } } }],
  };
  const text = Buffer.from(JSON.stringify(json)),
    length = text.length + alignment(text.length);
  const header = Buffer.alloc(20),
    bin = Buffer.alloc(8);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + length + used, 8);
  header.writeUInt32LE(length, 12);
  header.write('JSON', 16);
  bin.writeUInt32LE(used);
  bin.write('BIN', 4);
  const out = Buffer.concat([header, text, Buffer.alloc(length - text.length, 32), bin, ...chunks]);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, b.id + '.glb'), out);
  console.log(
    b.id,
    triangles + ' tris',
    animations.length + ' clips',
    Math.round(out.length / 1024) + ' KiB',
  );
}
