import {
  V,
  axisX,
  axisZ,
  loft,
  sweep,
  bead,
  spline,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
  abs,
  hypot,
  min,
  max,
} from '../miralan-herd/carve.mjs';
import { Q, Fauna, rotate, arc, pulse, loop } from './rig.mjs';
import { Clay } from './sculpt.mjs';
import { milk, charcoal, skullField } from './fur.mjs';
import { rudder, wings, foldWings, feather } from './wings.mjs';
import { swivel } from './paws.mjs';

const navy = rgb(0x13283f),
  char = rgb(0x282833),
  lapis = rgb(0x12589b),
  teal = rgb(0x167483);
const ice = rgb(0x74dede),
  gold = rgb(0xffbd35),
  apricot = rgb(0xe47c22),
  paprika = rgb(0xd73820),
  umber = rgb(0x8c462e);
const olive = rgb(0x838858),
  ash = rgb(0x717267),
  silver = rgb(0xd2cdb7),
  cream = rgb(0xffed9a);
const plans = {
  bird: {
    chest: [0.56, -0.006],
    neck: [0.718, 0.147],
    head: [0.965, 0.317],
    stride: [0.659, 1.641],
    leg: [0.104, [0.357, 0.033], [0.191, -0.093], [0.034, 0.031]],
  },
  berrybird: {
    chest: [0.593, -0.017],
    neck: [0.75, 0.155],
    head: [0.968, 0.335],
    stride: [0.762, 1.343],
    leg: [0.116, [0.391, 0.039], [0.253, -0.121], [0.037, 0.036]],
  },
  chick: {
    chest: [0.594, -0.042],
    neck: [0.719, 0.168],
    head: [0.95, 0.358],
    stride: [0.811, 1.167],
    leg: [0.121, [0.391, 0.047], [0.257, -0.124], [0.044, 0.039]],
  },
  penguin: {
    chest: [0.791, -0.008],
    neck: [1.107, 0.036],
    head: [1.386, 0.109],
    stride: [0.572, 0.927],
    leg: [0.163, [0.406, 0.026], [0.201, -0.123], [0.044, -0.004]],
  },
};
export const birds = Object.keys(plans);

function chest(m, b) {
  const { king, lei, small, penguin, g } = b;
  if (penguin) {
    m.part([0, 0.649, -0.032], [0.394, 0.572, 0.368], 'Body', 0.111);
    m.part([0, 0.947, 0.028], [0.333, 0.493, 0.313], 'Body', 0.127, -0.154);
    m.along(b.pose.get('Neck'), b.skull, 0.249, 0.156, 'Neck', 0.124);
  } else {
    const v = king ? 0.564 : small ? 0.458 : 0.595;
    m.part(
      [0, 0.602, -0.054],
      [small ? 0.317 : 0.298, small ? 0.33 : 0.342, v],
      'Body',
      0.116,
      small ? -0.088 : lei ? -0.324 : -0.427,
    );
    m.part([0, 0.619, 0.148], [0.282, 0.327, 0.29], 'Body', 0.099);
    m.along(b.pose.get('Neck'), b.skull, small ? 0.212 : 0.236, 0.149, 'Neck', 0.109);
  }
}
function plumage(b, p) {
  const { king, penguin, small } = b;
  const { x, y, z } = p,
    side = abs(x);
  const fleck = 0.018 * cos(27 * z + 16 * x) + 0.011 * sin(59 * y + 13 * z);
  if (penguin) {
    const back = wash(navy, 0.79 + 0.303 * sin(y * 7 + z * 3));
    const belly = smooth(0.046, 0.11, z + 0.112 * (1 - y) - 0.151 * side + 0.229 * fleck);
    return dye(back, milk, belly);
  }
  if (king) {
    const blaze = smooth(0.156, 0.066, side + 0.788 * fleck) * smooth(0.59, 0.813, y - 0.393 * z);
    const waist = smooth(0.662, 0.586, y - 0.507 * z + fleck);
    return dye(dye(lapis, ice, 0.889 * blaze), dye(apricot, gold, smooth(0.134, 0.356, z)), waist);
  }
  if (small) {
    const flax = dye(gold, cream, 0.41 + 0.339 * cos(y * 9 + z * 3));
    return dye(flax, milk, 0.589 * smooth(0.663, 0.394, y + fleck));
  }
  const bib = smooth(0.151, 0.368, z) * smooth(0.478, 0.659, y) * smooth(0.264, 0.148, side + 0.632 * fleck);
  const back = dye(ash, olive, smooth(0.527, 0.897, y - 0.21 * z));
  const down = dye(silver, gold, 0.232 + 0.19 * cos(12 * y + z));
  return dye(
    dye(back, down, smooth(0.742, 0.533, y - 0.184 * z + fleck)),
    dye(gold, apricot, smooth(0.855, 0.653, y)),
    bib,
  );
}
function crown(m, b) {
  const { king, penguin, small, lei } = b;
  const skull = penguin
    ? [
        [-0.267, 0.061, 0.086, -0.079],
        [-0.191, 0.172, 0.168, -0.151],
        [-0.064, 0.229, 0.221, -0.203],
        [0.069, 0.239, 0.207, -0.219],
        [0.189, 0.182, 0.138, -0.182],
        [0.261, 0.118, 0.051, -0.132],
        [0.284, 0.057, -0.027, -0.09],
      ]
    : small
      ? [
          [-0.283, 0.03, 0.048, -0.039],
          [-0.211, 0.193, 0.187, -0.168],
          [-0.092, 0.262, 0.256, -0.219],
          [0.031, 0.282, 0.269, -0.254],
          [0.158, 0.239, 0.212, -0.222],
          [0.26, 0.128, 0.111, -0.133],
          [0.29, 0.02, 0.024, -0.052],
        ]
      : [
          [-0.303, 0.036, 0.057, -0.056],
          [-0.219, 0.189, 0.15, -0.137],
          [-0.096, 0.261, 0.221, -0.197],
          [0.019, 0.277, 0.233, -0.222],
          [0.138, 0.231, 0.196, -0.184],
          [0.229, 0.148, 0.116, -0.126],
          [0.28, 0.037, 0.013, -0.061],
        ];
  const eye = penguin
    ? [0.156, 0.02, 0.042, 0.036, 0.551]
    : small
      ? [0.184, 0.023, 0.069, 0.069, 0.625]
      : king
        ? [0.161, 0.016, 0.059, 0.051, 0.461]
        : [0.162, 0.027, 0.057, 0.055, 0.496];
  const { face, island, make } = skullField(m, {
    center: b.skull,
    guide: skull,
    eye,
    pitch: penguin ? 0.047 : 0,
    slot: 22,
    paint: (x, y, z, dx, dy) => {
      const side = abs(x),
        radius = hypot(dx, dy);
      const eyeEdge = smooth(1.552, 1.122, radius);
      if (penguin) {
        const blaze =
          smooth(0.031, 0.002, abs(z + 0.029 - 0.383 * y) - 0.053) * smooth(0.01, 0.128, y + 0.057);
        const cheek = smooth(0.028, -0.051, y + 0.231 - 0.261 * z) * smooth(0.251, 0.101, z);
        const paint = dye(navy, milk, max(blaze, cheek));
        return dye(
          dye(paint, apricot, 0.261 * smooth(1.874, 1.162, radius)),
          charcoal,
          smooth(1.49, 0.893, radius),
        );
      }
      if (king) {
        const axis = y - 0.188 * z;
        const band = smooth(0.096, 0.025, abs(axis + 0.032)) * smooth(-0.167, 0.055, z);
        const stripe = smooth(0.096, 0.026, abs(y + 0.063 + 0.113 * z)) * smooth(-0.041, -0.129, z);
        const th = smooth(-0.118, -0.186, y - 0.063 * z) * smooth(0.174, 0.112, side);
        const ear = smooth(0.11, 0.052, hypot(0.682 * (z + 0.008), y + 0.047 - 0.206 * z));
        let paint = dye(teal, navy, smooth(0.061, -0.127, y + 0.397 * z));
        paint = dye(paint, milk, max(th, stripe));
        paint = dye(paint, navy, band);
        paint = dye(paint, apricot, ear);
        const cap = sin(79 * (z + 0.249 * side + 0.477 * y) + 0.473 * cos(x * 47)) * 0.5 + 0.5;
        const fleck = 0.5 + 0.5 * cos(103 * x - 0.79 * sin(39 * z) + 91 * y);
        paint = dye(
          paint,
          ice,
          0.956 * smooth(0.328, 0.966, cap) * smooth(0.02, 0.117, y) * (0.638 + 0.362 * fleck),
        );
        return dye(paint, navy, eyeEdge);
      }
      if (small) {
        const cheek = smooth(0.13, 0.028, hypot(z - 0.13, y + 0.09));
        const paint = dye(gold, cream, 0.607 + 0.276 * sin(11 * y));
        return dye(dye(paint, apricot, 0.437 * cheek), umber, 0.515 * eyeEdge);
      }
      const ring = smooth(0.085, 0.023, abs(y - 0.006 - 0.128 * z)) * smooth(-0.222, 0.082, z);
      const throat = smooth(-0.008, -0.066, y - 0.189 * z) * smooth(0.235, 0.123, side);
      const brow = smooth(0.024, 0.076, y) * smooth(0.006, 0.212, z);
      let paint = dye(ash, olive, smooth(-0.131, 0.062, y));
      paint = dye(paint, gold, brow * 0.614);
      paint = dye(paint, milk, ring);
      paint = dye(paint, cream, throat);
      return dye(paint, char, eyeEdge * 0.771);
    },
  });
  m.make(b.g, (p) => face(p, plumage(b, p)), {
    step: penguin ? 0.017 : 0.013,
    triangles: small ? 9630 : 8580,
    relax: 12,
    slot: small ? 26 : 16,
    island,
  });
  return make;
}

function bill(b, make) {
  const { g, small, penguin, king, lei } = b;
  const base = penguin ? 0.181 : small ? 0.222 : 0.192,
    len = king ? 0.628 : penguin ? 0.432 : small ? 0.214 : 0.301;
  const tone = king ? navy : lei ? paprika : small ? apricot : rgb(0xf86618);
  const lip = king ? 0.031 : penguin ? 0.056 : small ? 0.044 : 0.041;
  const width = king ? 0.076 : penguin ? 0.088 : small ? 0.094 : 0.072;
  const drop = king ? 0.036 : penguin ? 0.065 : small ? 0.073 : 0.043;
  const point = (x, y, t) => make(x, -lip + y - t * drop * (0.757 + 0.243 * t), base + t * len);
  const beak = b.joint('Beak', point(0, 0, 0), 'Head');
  b.billPoint = point(0, -0.006, 1);
  for (const lower of [false, true]) {
    const rows = [
      [0, 1.027, 1.023],
      [0.162, 0.912, 0.924],
      [0.33, 0.724, 0.775],
      [0.619, 0.514, 0.574],
      [0.86, 0.287, 0.413],
      [0.981, 0.123, 0.152],
      [1, 0.021, 0.039],
    ];
    loft(g, 17, 18, (t) => {
      const [u, w, h] = spline(rows, t),
        height = h * (small ? 0.092 : king ? 0.061 : 0.072);
      const line = lower ? -0.004 : 0.003;
      const center = point(0, line, u);
      return {
        center,
        rim: (a) => {
          const v = sin(a),
            j = cos(a),
            x = j * width * w;
          const py = (lower ? -1 : 1) * (v > 0 ? height * v * (lower ? 0.548 : 1) : 0.007 * v);
          const p = point(x, line + py, lower ? u * 0.961 : u);
          let color = dye(tone, king ? teal : gold, 0.176 + 0.202 * v + 0.118 * u);
          if (penguin) color = dye(color, navy, smooth(0.201, 0.824, v) * (lower ? 0.421 : 1));
          if (king && lower) color = dye(color, umber, 0.641);
          color = dye(color, navy, smooth(0.118, 0.014, u) * 0.719);
          color = dye(color, char, smooth(0.229, 0.023, v));
          return { point: p, color, skin: lower ? beak : 'Head', uv: [x, u * len], finish: [3, 0.433] };
        },
      };
    });
    if (!lower)
      for (const s of sides) {
        const p = point(width * 0.618 * s, small ? 0.049 : king ? 0.03 : 0.038, 0.289);
        bead(g, p, 0.006, 0.005, len * 0.038, 'Head', charcoal, { steps: 4, n: 8, slot: 5 });
      }
  }
}

function legs(b, leg) {
  const { penguin, small, king, g } = b;
  const toe = king ? rgb(0xe14c22) : small ? rgb(0xef9c33) : penguin ? rgb(0xf48345) : rgb(0xb27152);
  const claw = penguin || king ? charcoal : rgb(0x8c5144);
  const wide = penguin ? 0.076 : small ? 0.036 : 0.023;
  for (const s of sides) {
    const [x, ...joints] = leg,
      [a, k, f] = joints.map(([y, z]) => new V(x * s, y, z));
    const top = b.joint('Drumstick' + s, a, 'Body');
    const hock = b.joint('Tarsus' + s, k, top);
    const support = b.joint('Foot' + s, f, hock);
    const span = (a, k, r1, r2, skin, tone, slot = 0) =>
      sweep(
        g,
        [
          [...a.toArray(), r1],
          [...k.toArray(), r2],
        ],
        skin,
        tone,
        { n: 12, steps: 8, slot },
      );
    const fluff = small ? cream : king ? apricot : penguin ? navy : silver;
    const r = penguin ? 0.122 : small ? 0.074 : king ? 0.071 : 0.061;
    span(a, k, r, wide * 1.23, top, (t, a) => dye(fluff, toe, smooth(0.703, 0.967, t)));
    span(
      k,
      f,
      wide,
      wide * 0.776,
      hock,
      (t, a) => dye(toe, umber, 0.36 + 0.132 * cos(t * 62) + 0.219 * cos(a)),
      3,
    );
    bead(g, k, wide * 1.16, wide * 1.374, wide * 1.111, hock, toe, { n: 10, steps: 6, slot: 3 });
    bead(g, f, wide * 1.291, min(0.031, f.y - 0.003), 0.058, support, toe, { n: 10, steps: 5, slot: 3 });
    if (penguin) {
      const rows = [
        [-0.081, 0.035, 0.052, 0.019],
        [-0.039, 0.061, 0.041, 0.031],
        [0.041, 0.082, 0.03, 0.027],
        [0.172, 0.113, 0.019, 0.015],
        [0.209, 0.106, 0.016, 0.012],
        [0.227, 0.084, 0.012, 0.008],
      ];
      loft(g, 10, 18, (t) => {
        const [z, w, y, h] = spline(rows, t);
        const center = new V(f.x, y, f.z + z);
        return {
          center,
          rim: (a) => {
            const j = cos(a),
              v = sin(a),
              arch = cos(6.28 * j);
            const point = center.clone().add(new V(j * w, v * h, t ** 2 * arch * 0.016));
            const color = dye(toe, umber, 0.218 + 0.217 * arch - 0.112 * v);
            return { point, color, skin: support, uv: [z, w * j], finish: [3, 0.149] };
          },
        };
      });
    }
    const radius = penguin ? 0.028 : small ? 0.018 : 0.014;
    for (let i = penguin ? -1 : -2; i <= 1; i++) {
      const hind = i === -2;
      const dx = hind ? 0.014 : i * (penguin ? 0.098 : 0.091);
      const dz = hind ? -0.129 : (penguin ? 0.242 : small ? 0.206 : 0.169) - 0.027 * abs(i);
      const path = [
        [0, 0.036, 0, 1],
        [0.223, 0.03, 0.278, 0.957],
        [0.633, 0.026, 0.648, 0.772],
        [0.926, penguin ? 0.024 : 0.017, 0.939, 0.658],
        [1, 0.019, 1, 0.498],
      ];
      sweep(
        g,
        path.map(([lx, y, lz, r]) => [f.x + lx * dx, y, f.z + lz * dz, radius * r]),
        support,
        (t, a) => dye(toe, umber, 0.123 + 0.107 * cos(t * 47)),
        { axis: axisX, slot: 3, n: 7, steps: 9 },
      );
      const tip = [
        [0.927, 0.023, 0.936, 0.012],
        [1.038, 0.021, 1.047, 0.01],
        [1.116, 0.0055, 1.098, 0.0018],
      ];
      sweep(
        g,
        tip.map(([lx, y, lz, r]) => [f.x + lx * dx, y, f.z + lz * dz, r]),
        support,
        claw,
        { n: 6, steps: 4, slot: 3 },
      );
    }
    b.legs.push({ side: s, front: false, leg: [a, k, f], keys: [top, hock, support] });
  }
}

function stance(b, frame, leg, step) {
  const {
    keys,
    leg: [a, e, c],
  } = leg;
  const { p, q } = frame.world('Body');
  const hip = a.clone().sub(b.pose.get('Body')).applyQuaternion(q).add(p);
  const { reach = 0, lift = 0, lateral = 0, roll = 0, yaw = 0 } = step;
  const target = c.clone().add(new V(lateral, lift, reach));
  const length = a.distanceTo(e),
    shin = e.distanceTo(c);
  const v = target.clone().sub(hip),
    r = v.length();
  v.normalize();
  const x = Math.max(0.05, Math.min(length + shin - 0.011, r));
  hip.addScaledVector(v, r - x);
  const m = (length ** 2 + x ** 2 - shin ** 2) / (2 * x),
    d = Math.sqrt(max(0.00001, length ** 2 - m ** 2));
  const dir = new V(0, -v.z, v.y).normalize();
  const knee = hip.clone().addScaledVector(v, m).addScaledVector(dir, d);
  const delta = (a, e, hip, knee) =>
    new Q().setFromUnitVectors(e.clone().sub(a).normalize(), knee.clone().sub(hip).normalize());
  frame.place(keys[0], hip, delta(a, e, hip, knee));
  frame.place(keys[1], knee, delta(e, c, knee, target));
  frame.place(keys[2], target, rotate(roll, yaw));
}

function pace(b, leg, u, fast) {
  const h = fast ? 0.387 : 0.587,
    move = b.stride[fast ? 1 : 0];
  const t = loop(u + (leg.side > 0 ? 0.5 : 0)) - 0.5;
  if (abs(t) <= h * 0.5) return { reach: -t * move };
  const f = (loop(t) - h * 0.5) / (1 - h),
    a = 1 - f,
    k = sin(Math.PI * f);
  const reach = move * ((smooth(0, 1, f) - 0.5) * h - (1 - h) * (f * a ** 4 - a * f ** 4));
  const roll = (b.penguin ? 0.222 : 0.311) * k ** 1.716 * cos(Math.PI * f);
  return { reach, lift: (fast ? 0.171 : 0.112) * k ** 1.633 + 0.069 * abs(roll), roll };
}

function plansFor(b) {
  const { penguin, small, king, lei } = b;
  const flights = king || lei;
  const time = king ? 4.32 : penguin ? 4.87 : small ? 3.82 : 4.116;
  const moves = [
    ['Idle', time, 142],
    ['Walk', penguin ? 0.744 : 0.528, 68],
    ['Gallop', flights ? 0.217 : small ? 0.346 : 0.478, 76],
    ['Turn_Left', 0.532, 60],
    ['Turn_Right', 0.532, 60],
  ];
  for (const [name, duration, n] of moves)
    b.add(name, duration, n, (frame, u, beat) => {
      const idle = name === 'Idle',
        fast = name === 'Gallop',
        air = flights && fast;
      const turn = name === 'Turn_Right' ? 1 : name === 'Turn_Left' ? -1 : 0;
      const forager = small || lei;
      const peck =
        idle && forager
          ? max(
              arc(u, 0.059, 0.149, 0.16, 0.249),
              0.973 * arc(u, 0.216, 0.289, 0.299, 0.382),
              arc(u, 0.677, 0.753, 0.762, 0.861),
            )
          : 0;
      const look = idle ? 0.292 * pulse(u, 0.501, 0.174) - 0.196 * pulse(u, 0.91, 0.081) : turn * 0.142;
      const rocker = idle || air ? 0 : sin(beat + 1.483),
        bob = idle
          ? 0.008 * sin(beat * 2)
          : air
            ? 0.044 * cos(beat + 0.672)
            : (0.02 + (fast ? 0.022 : 0)) * (1 - cos(beat * 2));
      const waddle = penguin ? 0.078 : 0.021;
      const pitch = air ? 0.725 : peck * 0.516 + (!idle ? 0.063 * sin(beat * 2) : 0.018 * cos(beat));
      frame.offset('Body', rocker * waddle, (air ? 0.864 : 0) + bob - 0.069 * peck, air ? 0.052 : 0);
      frame.spin('Body', pitch, 0, -rocker * waddle * 1.132);
      frame.spin('Neck', air ? -0.301 : peck * 0.71 + 0.026 * sin(beat * 2), look * 0.234);
      frame.spin(
        'Head',
        air ? -0.362 : peck * 0.165 - 0.039 * sin(beat * 2),
        look,
        0.03 * sin(beat) + 0.069 * look,
      );
      // A feeding strike is driven by the tip of the bill. The pelvis and
      // feet stay in stance while the compliant neck closes the last gap.
      if (peck > 0.001) {
        const { p, q } = frame.world('Head');
        const tip = b.billPoint.clone().sub(b.skull).applyQuaternion(q).add(p);
        const gap = 0.012 - tip.y;
        const adjust = gap <= -0.036 ? 0 : gap >= 0.036 ? gap : (gap + 0.036) ** 2 / 0.144;
        const neck = frame.world('Neck');
        frame.place('Neck', neck.p.add(new V(0, adjust, 0)), neck.q);
      }
      const chirp = idle ? (pulse(u, 0.532, 0.052) + 0.78 * pulse(u, 0.643, 0.035)) * 0.157 : 0;
      frame.spin('Beak', chirp + 0.052 * peck * (1 - peck));
      frame.spin('Tail', (air ? -0.371 : 0) + 0.095 * sin(beat * (idle ? 3 : 1) - 0.304), 0.049 * cos(beat));
      let blink = idle ? max(pulse(u, 0.379, 0.032), pulse(u, 0.891, 0.031)) : 0;
      frame.size('Lids', 1, 1 - 0.964 * blink, 1);
      foldWings(b, frame, beat, Number(air), pitch);
      for (const leg of b.legs) {
        if (air) {
          frame.spin(leg.keys[0], 0.712);
          frame.spin(leg.keys[1], 0.337);
          frame.spin(leg.keys[2], 1.473);
        } else stance(b, frame, leg, idle ? {} : turn ? swivel(b, leg, u, turn) : pace(b, leg, u, fast));
      }
    });
}
export function makeBird(id) {
  const plan = plans[id],
    b = new Fauna(id, [0, ...plan.chest], { strideLength: plan.stride, turnArc: 0.851 });
  Object.assign(b, {
    king: id === 'bird',
    lei: id === 'berrybird',
    small: id === 'chick',
    penguin: id === 'penguin',
    legs: [],
    skull: new V(0, ...plan.head),
    stride: plan.stride,
  });
  b.joint('Neck', [0, ...plan.neck], 'Body');
  b.joint('Head', b.skull, 'Neck');
  const m = new Clay();
  chest(m, b);
  const make = crown(m, b);
  bill(b, make);
  details(b, make);
  legs(b, plan.leg);
  rudder(b);
  wings(b);
  plansFor(b);
  return b;
}

function details(b, make) {
  const { g, king, small } = b;
  if (king) {
    // Azure flecks along the crest. Sample the finished face itself for
    // their roots, not an approximation to the original profile.
    const p = b.skull;
    const points = g.p.slice();
    for (let i = 0; i < 8; i++) {
      for (let j = -4; j <= 4; j++) {
        const x = 0.049 * j + 0.014 * sin(3 * i),
          z = -0.194 + 0.044 * i - 0.061 * x;
        let best = 10,
          pt;
        for (const q of points) {
          if (q.y < p.y + 0.11) continue;
          const score = (x - q.x) ** 2 + (z + p.z - q.z) ** 2;
          if (score < best) {
            best = score;
            pt = q;
          }
        }
        if (!pt || best > 0.000156) continue;
        const normal = pt.clone().sub(p).normalize();
        const transverse = normal.clone().cross(axisZ).normalize();
        bead(g, pt, 0.013, 0.003, 0.008, 'Head', dye(ice, teal, 0.263 + 0.156 * sin(6.46 * j + 5 * i)), {
          up: normal,
          right: transverse,
          slot: 0,
          steps: 4,
          n: 6,
        });
      }
    }
  }
  if (!small) return;
  for (let j = -3; j <= 3; j++) {
    const x = 0.043 * j,
      arc = 1 - 0.051 * j * j;
    const y = 0.243 - 0.109 * abs(j / 3) ** 2;
    const guide = [
      [x, y - 0.047, 0.034, 0.029],
      [x + 0.011, y + 0.011, 0.011, 0.041],
      [x + 0.019, y + 0.048 * arc, -0.072, 0.031],
      [x + 0.027, y + 0.063 * arc, -0.134, 0.001],
    ];
    sweep(
      g,
      guide.map(([x, y, z, r]) => [...make(x, y, z).toArray(), r]),
      'Head',
      (t, a) => dye(gold, cream, 0.641 + 0.241 * t + 0.145 * sin(a)),
      { n: 7, steps: 8, slot: 13, hair: 0.084 },
    );
  }
  for (const s of sides) {
    for (let j = 0; j < 6; j++) {
      const f = j / 5,
        y = 0.559 + f * 0.214,
        k = sin(f * 3.141);
      const path = [
        [0.254, y, 0.119, 0.036],
        [0.292 + 0.026 * k, y - 0.02, 0.073, 0.061],
        [0.321 + 0.034 * k, y - 0.043, -0.032 - 0.018 * k, 0.049],
        [0.329 + 0.024 * k, y - 0.061, -0.11 - 0.043 * k, 0.004],
      ];
      feather(
        g,
        path.map(([x, ...rest]) => [x * s, ...rest]),
        [s, 0.09, -0.17],
        'Wing' + s,
        (u, a) => dye(cream, gold, 0.422 + 0.239 * sin(f * 12) - 0.331 * u),
        { steps: 7, soft: 0.427, slot: 26 },
      );
    }
  }
}
