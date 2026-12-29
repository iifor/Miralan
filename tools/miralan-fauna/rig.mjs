import { Quaternion as Q, Euler } from 'three';
import { V, xyz, Hide, tau, abs, mix, smooth } from '../miralan-herd/carve.mjs';
export { Q };
export const rotate = (x = 0, y = 0, z = 0) => new Q().setFromEuler(new Euler(x, y, z, 'YXZ'));
export const inv = (q) => q.clone().invert();
export const loop = (t) => t - Math.floor(t);
export const pulse = (u, at, w) => smooth(w, 0, abs(loop(u - at + 0.5) - 0.5));
export const arc = (u, a, b, c, d) => smooth(a, b, u) * smooth(d, c, u);

// The bind frame is the same +Z-facing coordinate system for every
// species. This also makes it possible to compare toe paths in metres.
export class Fauna {
  joints = [];
  pose = new Map();
  g = new Hide();
  clips = [];
  constructor(id, origin, extras = {}) {
    this.id = id;
    this.extras = { fauna: true, ...extras };
    this.joint('Body', origin);
    this.joint('Lids', origin, 'Body');
  }
  joint(name, at, parent) {
    if (this.pose.has(name) || (parent && !this.pose.has(parent)))
      throw Error('Bad joint ' + name + ' / ' + parent);
    const p = xyz(at);
    this.joints.push({ name, p, parent });
    this.pose.set(name, p);
    return name;
  }
  add(name, duration, n, animate) {
    const poses = [];
    for (let k = 0; k <= n; k++) {
      const frame = new Frame(this),
        u = k / n;
      animate(frame, u, u * tau);
      poses.push(frame.data);
    }
    const tracks = [];
    for (const { name: joint, p, parent } of this.joints) {
      for (const path of ['translation', 'rotation', 'scale']) {
        const rest =
          path === 'translation'
            ? (parent ? p.clone().sub(this.pose.get(parent)) : p).toArray()
            : path === 'rotation'
              ? [0, 0, 0, 1]
              : [1, 1, 1];
        const keys = poses.map((pose, i) => [(duration * i) / n, pose[joint][path] ?? rest]);
        const metric = path === 'rotation' ? 0.00031 : 0.00021;
        if (keys.every(([, k]) => k.every((x, i) => abs(x - rest[i]) < metric * 0.125))) continue;
        tracks.push({ joint, path, keys: reduce(keys, metric) });
      }
    }
    if (!tracks.length) throw Error(this.id + ' empty ' + name);
    this.clips.push({ name, tracks });
  }
}
class Frame {
  constructor(b) {
    this.b = b;
    this.data = Object.fromEntries(b.joints.map(({ name }) => [name, {}]));
    this.parents = new Map(b.joints.map(({ name, parent }) => [name, parent]));
  }
  spin(j, x = 0, y = 0, z = 0) {
    this.data[j].rotation = (x.isQuaternion ? x : rotate(x, y, z)).toArray();
  }
  offset(j, x = 0, y = 0, z = 0) {
    const parent = this.parents.get(j),
      at = this.b.pose.get(j).clone();
    if (parent) at.sub(this.b.pose.get(parent));
    this.data[j].translation = at.add(new V(x, y, z)).toArray();
  }
  size(j, x, y, z) {
    this.data[j].scale = [x, y, z];
  }
  world(j) {
    if (!j) return { q: new Q(), p: new V() };
    const record = this.data[j],
      parent = this.parents.get(j),
      up = this.world(parent);
    const p = record.translation
      ? new V().fromArray(record.translation)
      : this.b.pose
          .get(j)
          .clone()
          .sub(this.b.pose.get(parent) ?? new V());
    return {
      p: p.applyQuaternion(up.q).add(up.p),
      q: record.rotation ? up.q.multiply(new Q().fromArray(record.rotation)) : up.q,
    };
  }
  place(j, point, orientation) {
    const base = this.world(this.parents.get(j)),
      iq = inv(base.q);
    if (point) this.data[j].translation = xyz(point).sub(base.p).applyQuaternion(iq).toArray();
    if (orientation) this.data[j].rotation = iq.multiply(orientation).toArray();
  }
}
function reduce(keys, eps) {
  const keep = new Set([0, keys.length - 1]);
  function fit(a, b) {
    let worst = eps,
      m;
    for (let i = a + 1; i < b; i++) {
      const u = (i - a) / (b - a);
      for (const [j, x] of keys[i][1].entries()) {
        const d = abs(x - mix(keys[a][1][j], keys[b][1][j], u));
        if (d > worst) {
          worst = d;
          m = i;
        }
      }
    }
    if (m !== undefined) {
      keep.add(m);
      fit(a, m);
      fit(m, b);
    }
  }
  fit(0, keys.length - 1);
  return keys.filter((_, i) => keep.has(i));
}
