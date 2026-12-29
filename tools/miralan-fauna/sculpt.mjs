import { MeshoptSimplifier } from 'meshoptimizer';
import { sculpt } from '../miralan-duo/sculpt.mjs';
import { Hide, V, xyz, mix, sat, max, min, weights } from '../miralan-herd/carve.mjs';
await MeshoptSimplifier.ready;

// Smooth ellipsoids and tapered muscles, each with a named joint. Evaluating
// the influence field on the finished skin avoids leaking weights across the
// belly or between tucked paws that are a few millimetres apart in bind pose.
export class Clay {
  volumes = [];
  low = new V(Infinity, Infinity, Infinity);
  high = new V(-Infinity, -Infinity, -Infinity);
  part(center, r, bind, blend = 0.055, pitch = 0) {
    const p = xyz(center),
      [rx, ry, rz] = r,
      angle = Math.cos(pitch),
      s = Math.sin(pitch);
    const b = new V(rx, Math.abs(angle) * ry + Math.abs(s) * rz, Math.abs(angle) * rz + Math.abs(s) * ry);
    this.low.min(p.clone().sub(b));
    this.high.max(p.clone().add(b));
    const scale = min(rx, ry, rz);
    const distance = (x, y, z) => {
      x -= p.x;
      y -= p.y;
      z -= p.z;
      const v = y * angle + z * s,
        w = z * angle - y * s;
      return (Math.sqrt((x * x) / (rx * rx) + (v * v) / (ry * ry) + (w * w) / (rz * rz)) - 1) * scale;
    };
    this.volumes.push({ distance, bind, blend });
  }
  along(a, b, ra, rb, bind, blend = 0.046, shape = 1) {
    const p = xyz(a),
      q = xyz(b),
      d = q.clone().sub(p),
      k = 1 / max(1e-7, d.lengthSq());
    for (const [v, r] of [
      [p, ra],
      [q, rb],
    ]) {
      const h = r * max(1, shape);
      this.low.min(v.clone().addScalar(-h));
      this.high.max(v.clone().addScalar(h));
    }
    const distance = (x, y, z) => {
      x -= p.x;
      y -= p.y;
      z -= p.z;
      const t = sat(k * (d.x * x + d.y * y + d.z * z));
      x = (x - d.x * t) / shape;
      y -= d.y * t;
      z -= d.z * t;
      return Math.sqrt(x * x + y * y + z * z) - mix(ra, rb, t);
    };
    this.volumes.push({ distance, bind, blend });
  }
  make(g, paint, { step = 0.029, triangles = 12400, relax = 5, slot = 16, uv, finish, island } = {}) {
    const m = new Hide(),
      volumes = this.volumes;
    function field(x, y, z, skin = false) {
      let result = 10,
        binding = 'Body';
      for (let i = 0; i < volumes.length; i++) {
        const { distance, blend, bind } = volumes[i];
        const d = distance(x, y, z);
        if (d > result + blend) continue;
        const h = blend > 0 ? sat(0.5 + (0.5 * (result - d)) / blend) : 1;
        if (skin) binding = weights(binding, typeof bind === 'function' ? bind(new V(x, y, z)) : bind, h);
        result = mix(result, d, h) - blend * h * (1 - h);
      }
      return skin ? binding : result;
    }
    this.field = field;
    const margin = 0.124 + step;
    sculpt(m, {
      box: [
        ...this.low.clone().addScalar(-margin).toArray(),
        ...this.high.clone().addScalar(margin).toArray(),
      ],
      step,
      field,
      paint,
      bind: (p) => field(p.x, p.y, p.z, true),
      tint: uv ?? ((p) => [p.z, p.y]),
      longitude: finish ?? ((p) => [slot, p.x]),
    });
    const links = m.p.map(() => new Set());
    for (let i = 0; i < m.tri.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = m.tri[i + j],
          b = m.tri[i + ((j + 1) % 3)];
        links[a].add(b);
        links[b].add(a);
      }
    for (let pass = 0; pass < relax; pass++) {
      const prior = m.skin;
      m.skin = prior.map((old, id) => {
        const merged = {};
        for (const ref of links[id])
          for (const [k, w] of Object.entries(prior[ref])) {
            if (w > 0.00003) merged[k] = (merged[k] ?? 0) + w / links[id].size;
          }
        return weights(old, merged, 0.771);
      });
    }
    // Retain the dense eye sockets. Lock the border during reduction
    // so the fur and eyelid islands meet with exactly the same normals.
    const eye = [],
      coat = [];
    if (island) {
      const local = m.p.map(island);
      for (let j = 0; j < m.tri.length; j += 3) {
        const a = m.tri[j],
          b = m.tri[j + 1],
          c = m.tri[j + 2];
        const list = local[a] && local[b] && local[c] ? eye : coat;
        list.push(a, b, c);
      }
    } else m.tri.forEach((i) => coat.push(i));
    let body = coat;
    if (coat.length > 3 * triangles) {
      const coords = Float32Array.from(m.p.flatMap((v) => v.toArray()));
      const [indices] = MeshoptSimplifier.simplify(
        Uint32Array.from(coat),
        coords,
        3,
        3 * triangles,
        0.0031,
        island ? ['LockBorder'] : [],
      );
      body = Array.from(indices);
    }
    m.tri = body.concat(eye);
    m.normalise();
    g.copyFaces(m, 0, body.length);
    if (eye.length) {
      for (const i of new Set(eye)) {
        const pane = island(m.p[i]);
        m.uv[i] = pane.uv;
        m.finish[i] = pane.finish;
      }
      g.copyFaces(m, body.length, m.tri.length);
    }
  }
}
