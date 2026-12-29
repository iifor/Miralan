import {
  V,
  axisY,
  axisZ,
  sweep,
  bead,
  weights,
  mix,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
  abs,
  hypot,
} from '../miralan-herd/carve.mjs';
import { Fauna, pulse } from './rig.mjs';
import { Clay } from './sculpt.mjs';
import { milk, ear, skullField, snout } from './fur.mjs';

const umber = rgb(0x67413a),
  ink = rgb(0x302033),
  umberLight = rgb(0x945644),
  honey = rgb(0xeab272);
const wing = rgb(0x3d283d),
  skin = rgb(0xab655c),
  rim = rgb(0x754559);
export const airborne = ['bat'];
export function makeAirborne(id) {
  return bat();
}

// A single finger path is shared by both neighbouring panels and the
// raised bone. The two surfaces have separate normals on either side.
function sail(g, s, a, b, bow, { arc = 0.061, grain = 0.21, steps = 16, cuts = 16 } = {}) {
  for (const back of [false, true]) {
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        A = a(u),
        B = b(u);
      const length = A.p.distanceTo(B.p);
      for (let j = 0; j <= cuts; j++) {
        const v = j / cuts,
          w = sin(v * Math.PI);
        const p = A.p.clone().lerp(B.p, v);
        p.addScaledVector(bow, length * w * (arc * u ** 2));
        p.y += length * (0.062 * w + 0.009 * sin(v * 3 * Math.PI) * w) * sin(u * Math.PI);
        const bind = weights(A.bind, B.bind, v);
        const color = dye(back ? rim : wing, back ? skin : rim, 0.411 * w + 0.24 * u);
        const id = g.vertex(p, color, bind, [u, v], [30, grain]);
        if (i && j) {
          const a = id - cuts - 2,
            b = id - cuts - 1,
            c = id - 1;
          if (back !== s > 0) {
            g.face(a, b, id);
            g.face(a, id, c);
          } else {
            g.face(a, id, b);
            g.face(a, c, id);
          }
        }
      }
    }
  }
}
function link(a, b, bend = null) {
  return (u) => {
    const p = a.p.clone().lerp(b.p, u);
    if (bend) p.addScaledVector(bend, sin(u * Math.PI));
    return { p, bind: weights(a.bind, b.bind, u) };
  };
}
const pin = (p, bind) => ({ p, bind });
function ridge(g, line, r, h, tone = umberLight, n = 8) {
  const path = Array.from({ length: 17 }, (_, i) => {
    const q = line(i / 16);
    return [...q.p.toArray(), mix(r, h, i / 16)];
  });
  sweep(
    g,
    path,
    (p, t) => line(t).bind,
    (u, a) => wash(tone, 0.911 + 0.159 * sin(a)),
    { n, slot: 3, steps: 16, axis: axisY, shine: 0.232 },
  );
}
function arms(b, s) {
  const g = b.g;
  const X = (x, y, z) => new V(s * x, y, z);
  const bone = (key, point, parent) => pin(point, b.joint(key + s, point, parent));
  const shoulder = bone('Arm', X(0.179, 0.336, 0.228), 'Body');
  const elbow = bone('Elbow', X(0.505, 0.353, -0.049), shoulder.bind);
  const wrist = bone('Wrist', X(0.916, 0.421, 0.365), elbow.bind);
  const wing = bone('Wing', wrist.p, wrist.bind);
  const foot = bone('Foot', X(0.317, 0.161, -0.514), 'Body');
  const haunch = pin(X(0.107, 0.239, -0.164), 'Body');
  const tail = pin(X(0, 0.121, -0.787), 'Tail');
  const root = pin(X(0, 0.235, -0.277), 'Body');
  const arm = link(shoulder, elbow, new V(0, 0.047, 0.013));
  const radius = link(elbow, wrist, new V(0, 0.036, 0.006));
  const thumb = link(shoulder, wrist, new V(0, 0.054, 0.002));
  const thigh = link(haunch, foot, new V(0.026 * s, 0.027, 0.013));
  const rib = link(shoulder, haunch);
  const towards = new V(0, 0.016, 1);
  sail(
    g,
    s,
    thumb,
    (u) => {
      const f = 0.5;
      return u < f ? arm(u / f) : radius((u - f) / (1 - f));
    },
    new V(),
    { arc: 0, steps: 32 },
  );
  sail(g, s, rib, arm, new V(), { arc: 0, grain: 0.25 });
  ridge(g, arm, 0.056, 0.038);
  ridge(g, radius, 0.046, 0.022);
  ridge(g, thumb, 0.018, 0.016);
  ridge(g, thigh, 0.063, 0.016);
  bead(g, wrist.p, 0.039, 0.027, 0.041, wrist.bind, umberLight, { slot: 3, n: 9 });
  const thumbHook = [
    [0.917, 0.421, 0.376, 0.017],
    [0.927, 0.441, 0.419, 0.015],
    [0.954, 0.457, 0.442, 0.008],
    [0.971, 0.475, 0.436, 0.0009],
  ];
  sweep(
    g,
    thumbHook.map(([x, ...r]) => [s * x, ...r]),
    wrist.bind,
    (t) => dye(umberLight, honey, t),
    { n: 7, steps: 8 },
  );
  const reach = [
    [1.993, 0.318, -0.039],
    [1.817, 0.264, -0.286],
    [1.413, 0.212, -0.549],
    [0.925, 0.171, -0.638],
  ];
  const fingers = [];
  for (const [i, row] of reach.entries()) {
    const root = bone('Finger' + i + '_', wrist.p, wing.bind);
    const end = pin(X(...row), root.bind);
    const curve = new V((i ? 1 : 0.18) * s * 0.041, 0.061, 0.044 - i * 0.011);
    const line = link(root, end, curve);
    ridge(g, line, i === 0 ? 0.024 : 0.018, 0.0051);
    fingers.push(line);
    if (i) sail(g, s, fingers[i - 1], line, towards, { arc: 0.189, grain: 0.174 });
  }
  const inner = (u) => radius(1 - u);
  const finger = fingers.at(-1),
    little = finger(1);
  sail(g, s, finger, inner, new V(), { arc: 0, grain: 0.398 });
  const end = link(elbow, little);
  // Fill the large plagiopatagium from ankle to fifth digit and
  // the smaller tail membrane. The foot retains its own curl.
  sail(g, s, thigh, end, towards, { arc: 0.153, grain: 0.497 });
  ridge(g, link(foot, little, new V(0, 0.0015, 0.153 * foot.p.distanceTo(little.p))), 0.009, 0.006, skin, 5);
  sail(g, s, link(root, tail), thigh, towards, { arc: 0.159, grain: 0.204 });
  for (let i = -2; i <= 2; i++) {
    const path = [
      [0.312, 0.177, -0.485, 0.011],
      [0.323 + 0.013 * i, 0.14, -0.54, 0.009],
      [0.333 + 0.021 * i, 0.131, -0.588, 0.006],
      [0.329 + 0.023 * i, 0.154, -0.602, 0.001],
    ];
    sweep(
      g,
      path.map(([x, ...r]) => [s * x, ...r]),
      foot.bind,
      (t) => dye(umberLight, honey, t),
      { n: 5, steps: 6 },
    );
  }
}

function bat() {
  const b = new Fauna('bat', [0, 0.301, 0], { modelHeight: 0.882, datum: 0 });
  const g = b.g;
  b.joint('Neck', [0, 0.36, 0.234], 'Body');
  const head = new V(0, 0.404, 0.423);
  b.joint('Head', head, 'Neck');
  b.joint('Tail', [0, 0.22, -0.283], 'Body');
  const coat = new Clay();
  coat.part([0, 0.303, 0.041], [0.251, 0.231, 0.456], 'Body', 0.047, -0.088);
  coat.part([0, 0.314, 0.164], [0.267, 0.246, 0.32], 'Body', 0.034);
  coat.along([0, 0.367, 0.25], head, 0.196, 0.127, 'Neck', 0.078);
  const guide = [
    [-0.194, 0.018, 0.037, -0.041],
    [-0.126, 0.191, 0.164, -0.151],
    [-0.028, 0.222, 0.207, -0.207],
    [0.103, 0.201, 0.157, -0.184],
    [0.157, 0.159, 0.096, -0.147],
    [0.217, 0.111, 0.044, -0.117],
    [0.267, 0.057, -0.014, -0.079],
    [0.278, 0.017, -0.029, -0.057],
  ];
  const { face, island, make } = skullField(coat, {
    center: head,
    guide,
    eye: [0.149, 0.021, 0.041, 0.035, 0.875],
    slot: 22,
    pitch: 0.137,
    paint: (x, y, z, dx, dy) => {
      const band = smooth(-0.007, 0.146, y);
      const line = smooth(0.219, 0.037, abs(x)) + 0.097 * cos(z * 63);
      const fur = dye(ink, umberLight, band + 0.156 * line);
      const cheek = dye(fur, honey, smooth(0.011, -0.136, y) * smooth(0.034, 0.18, z) * 0.838);
      const c = dye(cheek, skin, smooth(0.17, 0.241, z));
      return dye(c, ink, smooth(1.763, 1.083, hypot(dx, dy)));
    },
  });
  coat.make(
    g,
    (p) =>
      face(
        p,
        dye(dye(umber, umberLight, 0.35 + 0.177 * cos(12 * p.z)), honey, 0.801 * smooth(0.31, 0.106, p.y)),
      ),
    {
      island,
      slot: 24,
      step: 0.014,
      triangles: 8180,
      relax: 10,
    },
  );
  snout(g, make, { w: 0.077, h: 0.036, z: 0.263, y: -0.038, d: 0.028, paint: skin, split: true });
  for (const s of sides) {
    const path = [
      [0.026, -0.052, 0.26, 0.011],
      [0.061, -0.043, 0.262, 0.014],
      [0.069, -0.016, 0.233, 0.012],
      [0.058, 0.013, 0.217, 0.006],
    ];
    sweep(
      g,
      path.map(([x, y, z, r]) => [...make(x * s, y, z).toArray(), r]),
      'Head',
      (t) => dye(skin, ink, t),
      { axis: axisZ, n: 7, steps: 8 },
    );
  }
  const lip = [
    [-0.079, -0.07, 0.189, 0.001],
    [-0.067, -0.098, 0.219, 0.006],
    [0, -0.104, 0.254, 0.008],
    [0.063, -0.098, 0.219, 0.006],
    [0.079, -0.07, 0.189, 0.001],
  ];
  sweep(
    g,
    lip.map(([x, y, z, r]) => [...make(x, y, z).toArray(), r]),
    'Head',
    ink,
    { steps: 12, n: 6, axis: axisY, slot: 5 },
  );
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 0.122 + 0.009 * i;
      const tuft = [
        [x, -0.026 - 0.019 * i, 0.116, 0.026],
        [x + 0.071, -0.051 - 0.013 * i, 0.014, 0.028],
        [x + 0.104, -0.098 - 0.016 * i, -0.093, 0.002],
      ];
      sweep(
        g,
        tuft.map(([x, y, z, r]) => [...make(s * x, y, z).toArray(), r]),
        'Head',
        (t) => dye(ink, umberLight, 0.091 + 0.324 * t + 0.061 * i),
        { n: 7, steps: 6, slot: 13, hair: 0.08 },
      );
    }
    const key = 'Ear' + s;
    ear(
      g,
      b,
      key,
      make(0.132 * s, 0.077, 0.014),
      [0.124 * s, 0.344, -0.102],
      [0.191 * s, 0, 1],
      0.127,
      umber,
      skin,
      { type: 'pig', rim: umberLight, tip: ink, curve: -0.113, n: 22, steps: 17 },
    );
    sweep(
      g,
      [
        [s * 0.147, 0.49, 0.424, 0.032],
        [s * 0.212, 0.547, 0.429, 0.028],
        [s * 0.223, 0.607, 0.421, 0.02],
        [s * 0.217, 0.639, 0.402, 0.006],
      ],
      key,
      (t) => dye(skin, umber, t),
      { slot: 6, n: 9, steps: 11 },
    );
    sweep(
      g,
      [
        [s * 0.061, -0.073, 0.226, 0.012],
        [s * 0.061, -0.091, 0.234, 0.011],
        [s * 0.058, -0.116, 0.227, 0.001],
      ].map(([x, y, z, r]) => [...make(x, y, z).toArray(), r]),
      'Head',
      milk,
      { slot: 2, n: 7, steps: 6 },
    );
    arms(b, s);
  }
  b.add('Idle', 1.497, 154, (frame, u, beat) => {
    const f = beat * 6,
      flap = sin(f),
      lift = cos(f);
    frame.offset('Body', 0, 0.052 * sin(f - 0.718) + 0.013 * sin(beat), 0);
    frame.spin('Body', 0.086 * cos(f - 0.2) - 0.024, 0, 0.044 * sin(beat * 2));
    frame.spin('Neck', 0.044 * flap, 0.109 * cos(beat));
    frame.spin('Head', -0.049 * lift, 0.042 * cos(beat * 2));
    frame.size('Lids', 1, 1 - 0.971 * pulse(u, 0.479, 0.079), 1);
    frame.spin('Tail', -0.121 + 0.114 * cos(f - 0.754));
    for (const s of sides) {
      frame.spin('Ear' + s, 0.076 * sin(f - 0.857), s * 0.23 * sin(beat * 2), s * 0.101 * flap);
      frame.spin('Arm' + s, -0.083 * lift, 0.076 * s * lift, s * (0.619 * flap + 0.141));
      frame.spin(
        'Elbow' + s,
        0.104 * sin(f),
        s * (0.157 * lift - 0.08),
        s * (0.421 * sin(f - 0.671) - 0.024),
      );
      frame.spin(
        'Wrist' + s,
        0.161 * cos(f - 0.189),
        s * 0.227 * cos(f),
        s * (0.311 * sin(f - 1.341) - 0.154),
      );
      frame.spin('Wing' + s, -0.082 * cos(f - 0.137), s * 0.142 * lift, s * 0.129 * sin(f - 1.213));
      frame.spin('Foot' + s, 0.158 * cos(f - 0.541), 0, s * (0.114 * flap + 0.028));
      for (let j = 0; j < 4; j++) {
        frame.spin(
          'Finger' + j + '_' + s,
          -0.073 * cos(f - 0.352 * j),
          s * (0.088 * sin(f + 0.6 * j) - 0.024 * j),
          s * 0.098 * sin(f - 0.4 * j),
        );
      }
    }
  });
  return b;
}
