import { V, xyz, spline, sides, rgb, smooth, weights, axisX } from './carve.mjs';

// Measurements in the working scale of each sculpt (fox 3:1). The game
// fits the standing height to the site's authored scale. Legs run from the
// shoulder/hip through elbow/stifle, carpus/hock and fetlock to the toe.
const guides = {
  Horse: {
    neck: [
      [1.066, 0.285],
      [1.238, 0.413],
      [1.421, 0.548],
      [1.572, 0.691],
    ],
    fore: [0.162, [1.024, 0.363], [0.791, 0.209], [0.497, 0.365], [0.159, 0.334], [0.079, 0.383]],
    hind: [0.166, [1.121, -0.667], [0.774, -0.49], [0.483, -0.832], [0.157, -0.787], [0.079, -0.738]],
    tail: [
      [1.198, -0.951],
      [1.115, -1.046],
      [0.947, -1.111],
      [0.719, -1.15],
      [0.487, -1.207],
      [0.253, -1.268],
      [0.147, -1.27],
    ],
    face: [0.739, 1, 1],
    ear: [0.081, 0.108, 0.009],
    stride: [1.38, 2.55],
    coat: [0xa84d29, 0xda8042, 0x482125, 0x321e24, 0xffefd2, 0x201a23, 0x603533],
  },
  Donkey: {
    neck: [
      [1.022, 0.247],
      [1.153, 0.393],
      [1.302, 0.544],
      [1.422, 0.68],
    ],
    fore: [0.17, [0.979, 0.348], [0.744, 0.23], [0.47, 0.344], [0.157, 0.316], [0.074, 0.36]],
    hind: [0.169, [1.027, -0.71], [0.738, -0.535], [0.441, -0.885], [0.144, -0.81], [0.074, -0.765]],
    tail: [
      [1.163, -0.98],
      [1.074, -1.122],
      [0.926, -1.18],
      [0.76, -1.23],
      [0.593, -1.274],
      [0.412, -1.268],
      [0.278, -1.242],
    ],
    face: [0.713, 1.035, 1.075],
    ear: [0.082, 0.113, 0.006],
    stride: [1.24, 2.22],
    coat: [0x887465, 0xc09e78, 0x3e3842, 0x3b3232, 0xffefd3, 0x251f2c, 0x574445],
  },
  Cow: {
    neck: [
      [1.045, 0.208],
      [1.07, 0.434],
      [1.125, 0.64],
      [1.167, 0.857],
    ],
    fore: [0.176, [0.982, 0.313], [0.72, 0.158], [0.424, 0.313], [0.141, 0.272], [0.068, 0.31]],
    hind: [0.197, [1.064, -0.879], [0.748, -0.713], [0.448, -1.047], [0.142, -0.981], [0.068, -0.943]],
    tail: [
      [1.233, -1.129],
      [1.145, -1.267],
      [0.953, -1.288],
      [0.755, -1.296],
      [0.531, -1.333],
      [0.35, -1.364],
      [0.229, -1.343],
    ],
    face: [0.566, 1, 1],
    ear: [0.14, 0.039, 0.022],
    stride: [1.22, 2.06],
    coat: [0xbb652f, 0xe8a255, 0x79382b, 0x522f2c, 0xffe7bd, 0x341f23, 0x854733],
  },
  Fox: {
    neck: [
      [1.025, 0.58],
      [1.114, 0.747],
      [1.222, 0.931],
      [1.296, 1.12],
    ],
    fore: [0.173, [0.965, 0.632], [0.757, 0.477], [0.422, 0.613], [0.141, 0.589], [0.066, 0.641]],
    hind: [0.188, [1.05, -0.386], [0.786, -0.148], [0.474, -0.58], [0.169, -0.501], [0.066, -0.427]],
    tail: [
      [1.083, -0.537],
      [1.012, -0.821],
      [0.839, -1.12],
      [0.675, -1.367],
      [0.527, -1.636],
      [0.453, -1.89],
      [0.458, -2.134],
    ],
    face: [0.214, 1, 1],
    ear: [0.119, 0.121, 0.026],
    stride: [1.4, 2.95],
    coat: [0xd1531d, 0xf09c38, 0x8b3722, 0x34232b, 0xffefd6, 0x211c2a, 0x663333],
  },
};
export const herd = Object.keys(guides);
export function animal(id) {
  const data = guides[id],
    fox = id === 'Fox',
    cow = id === 'Cow',
    ass = id === 'Donkey',
    horse = id === 'Horse';
  const [pitch, length, width] = data.face;
  const [base, honey, shadow, boot, cream, ink, umber] = data.coat.map(rgb);
  const neck = data.neck.map(([y, z]) => new V(0, y, z)),
    head = neck.at(-1);
  const forward = new V(0, 0, 1).applyAxisAngle(axisX, pitch);
  const up = new V(0, 1, 0).applyAxisAngle(axisX, pitch);
  function skull(x, y, z) {
    return head
      .clone()
      .addScaledVector(axisX, x * width)
      .addScaledVector(up, y * width)
      .addScaledVector(forward, z * length);
  }
  const joints = [];
  function joint(name, p, parent) {
    joints.push({ name, p, parent });
    return name;
  }
  joint('Body', new V(0, 1, 0));
  neck.forEach((p, i) => joint(i === 3 ? 'Head' : 'Neck' + (i + 1), p, i ? 'Neck' + i : 'Body'));
  joint('Lids', head, 'Head');
  joint('Jaw', skull(0, -0.072, 0.078), 'Head');
  const legs = [];
  for (const side of sides) {
    const [x, y, z] = data.ear;
    joint('Ear' + side, skull(side * x, y, z), 'Head');
    for (const front of [true, false]) {
      const [x, ...points] = front ? data.fore : data.hind;
      const leg = points.map(([y, z]) => new V(x * side, y, z));
      const names = front
        ? ['Arm', 'Elbow', 'Carpus', 'Pastern', 'Hand']
        : ['Thigh', 'Stifle', 'Hock', 'Fetlock', 'Foot'];
      const keys = leg.map((p, i) => joint(names[i] + side, p, i ? names[i - 1] + side : 'Body'));
      legs.push({ side, front, x, leg, keys });
    }
  }
  const tail = data.tail.map(([y, z]) => new V(0, y, z));
  tail.forEach((p, i) => joint('Tail' + i, p, i ? 'Tail' + (i - 1) : 'Body'));
  if (cow) joint('Bell', new V(0, 0.854, 0.67), 'Neck1');
  const pose = new Map(joints.map(({ name, p }) => [name, p]));
  return {
    id,
    fox,
    cow,
    ass,
    horse,
    base,
    honey,
    shadow,
    boot,
    cream,
    ink,
    umber,
    skull,
    up,
    forward,
    pitch,
    neck,
    head,
    legs,
    joints,
    pose,
    tail,
    stride: data.stride,
  };
}

export function tailShape(b, t) {
  const p = spline(
      b.tail.map((v) => v.toArray()),
      t,
    ),
    k = t * (b.tail.length - 1);
  const i = Math.min(Math.floor(k), b.tail.length - 2);
  return { p: xyz(p), skin: weights('Tail' + i, 'Tail' + (i + 1), k - i) };
}
export function neckSkin(b, p) {
  const a = b.neck[0],
    axis = b.head.clone().sub(a);
  const slope = b.cow ? 0.12 : b.fox ? 0.301 : 0.434;
  const u = (p.z - a.z + slope * (p.y - a.y)) / (axis.z + slope * axis.y);
  let bind = weights('Body', 'Neck1', smooth(-0.319, 0.199, u));
  bind = weights(bind, 'Neck2', smooth(0.027, 0.496, u));
  bind = weights(bind, 'Neck3', smooth(0.397, 0.852, u));
  return weights(bind, 'Head', smooth(0.746, 1.077, u));
}
