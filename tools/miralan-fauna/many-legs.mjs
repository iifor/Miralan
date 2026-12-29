import {
  V,
  xyz,
  axisX,
  axisY,
  axisZ,
  loft,
  sweep,
  bead,
  spline,
  mix,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
  abs,
  min,
  max,
} from '../miralan-herd/carve.mjs';
import { Fauna, rotate, pulse, loop, Q } from './rig.mjs';
import { lens } from './bugs.mjs';

const ink = rgb(0x26212b),
  tobacco = rgb(0x623038),
  red = rgb(0xe5331c),
  scarlet = rgb(0xfe5925);
const gold = rgb(0xf6b741),
  sun = rgb(0xffda58),
  porcelain = rgb(0xffebc9),
  nut = rgb(0xb87938);
export const crawlers = ['crab', 'silkSpider'];

function jointed(g, a, e, r, t, skin, tone, crab, terminal = false) {
  const start = xyz(a),
    end = xyz(e),
    p = (u, w) => [...start.clone().lerp(end, u).toArray(), w];
  const rows = [
    p(-0.013, 0.62 * r),
    p(0.078, r),
    p(crab ? 0.439 : 0.253, mix(r, t, 0.27) * (crab ? 1.137 : 0.976)),
    p(0.784, mix(r, t, 0.731)),
    p(0.949, t),
    p(1, terminal ? 0.001 : 0.66 * t),
  ];
  const paint = (u, v) => {
    let pigment = typeof tone === 'function' ? tone(u, v) : tone;
    const shadow = smooth(0.137, 0.022, u) * 0.457 + smooth(0.808, 0.961, u) * 0.327;
    if (terminal) pigment = dye(pigment, ink, smooth(0.613, 0.972, u));
    return dye(wash(pigment, 0.869 + 0.147 * cos(v)), ink, shadow);
  };
  const axis = abs(end.z - start.z) > abs(end.x - start.x) ? axisX : axisZ;
  sweep(g, rows, skin, paint, { steps: crab ? 10 : 14, n: 8, axis, slot: 32, shine: crab ? 0.761 : 0.476 });
}

function legs(b) {
  const { g, crab } = b;
  // Four ambulatory pairs. The crab's chelipeds and the spider's short
  // palps are articulated separately and never serve as walking legs.
  for (const side of sides)
    for (let j = 0; j < 4; j++) {
      const key = j + '_' + side;
      const u = j / 3;
      const x = crab ? [0.963, 1.136, 1.112, 0.933][j] : [0.626, 0.886, 0.944, 0.742][j];
      const z = crab ? [0.242, -0.111, -0.5, -0.816][j] : [1.102, 0.881, -0.641, -1.091][j];
      const pos = (x, y, z) => new V(x * side, y, z);
      const c = crab
        ? pos(j === 3 ? 0.263 : 0.339, 0.319, 0.129 - 0.15 * j)
        : pos(0.132, 0.242, 0.264 - 0.087 * j);
      const e = crab
        ? pos(x * 0.781, 0.642 - 0.063 * u, c.z + (z - c.z) * 0.417)
        : pos(x * 0.636, 0.652 - 0.056 * sin(4 * u), c.z + (z - c.z) * 0.412);
      const d = crab ? pos(x * 1.049, 0.223, z * 0.924) : pos(x * 0.889, 0.226, z * 0.811);
      const f = pos(x, 0.007, z);
      const upper = b.joint('Femur' + key, c, 'Body');
      const lower = b.joint('Shin' + key, e, upper);
      const tip = b.joint('Tarsus' + key, d, lower);
      const stripe = (u, a) =>
        dye(ink, dye(nut, sun, 0.45 + 0.424 * sin(a)), smooth(0.123, 0.416, sin(16 * u - 2.202)));
      const shell = (u, a) => dye(tobacco, scarlet, smooth(0.177, 0.867, u) * (0.317 + 0.246 * sin(a)));
      const color = crab ? shell : stripe;
      const r = crab ? 0.064 : 0.032;
      jointed(g, c, e, r * 1.039, r * 0.821, upper, color, crab);
      jointed(g, e, d, r * 0.941, r * 0.63, lower, color, crab);
      jointed(g, d, f, r * 0.601, r * 0.131, tip, crab ? nut : stripe, crab, true);
      for (const [p, w, k] of [
        [e, r * 0.961, lower],
        [d, r * 0.731, tip],
      ]) {
        bead(g, p, w, w * 0.994, w, k, crab ? dye(tobacco, red, 0.213) : ink, { slot: 32, steps: 6, n: 9 });
      }
      if (!crab) {
        for (let i = 0; i < 8; i++) {
          const point = e.clone().lerp(d, 0.183 + i * 0.092);
          const q = point.clone().add(new V(side * (i % 2 ? 0.036 : -0.026), -0.027, 0.019 * sin(i * 2.32)));
          sweep(
            g,
            [
              [...point.toArray(), 0.005],
              [...q.toArray(), 0.0006],
            ],
            lower,
            ink,
            { n: 4, steps: 2, slot: 5, axis: axisZ },
          );
        }
      }
      b.legs.push({ c, e, d, f, upper, lower, tip, side, j });
    }
}

function plant(b, frame, l, reach = 0, lift = 0, pivot = 0) {
  const { side, c, e, d, f, upper, lower, tip } = l;
  const { p, q } = frame.world('Body');
  const hip = c.clone().sub(b.pose.get('Body')).applyQuaternion(q).add(p);
  const end = f.clone().applyAxisAngle(axisY, pivot);
  end.y += lift;
  end.x += reach;
  const toe = rotate(0, pivot, -0.733 * reach + side * 0.624 * lift);
  const ankle = d.clone().sub(f).applyQuaternion(toe).add(end);
  const dir = ankle.clone().sub(hip),
    length = dir.length();
  dir.normalize();
  const a = c.distanceTo(e),
    h = d.distanceTo(e);
  const len = min(a + h - 0.012, max(length, 0.073));
  hip.addScaledVector(dir, length - len);
  const x = (a * a - h * h + len * len) / (2 * len);
  const rise = Math.sqrt(max(0.001, a * a - x * x));
  const pole = e.clone().sub(c);
  const bind = d.clone().sub(c).normalize();
  pole.addScaledVector(bind, -bind.dot(pole)).normalize();
  pole.applyQuaternion(new Q().setFromUnitVectors(bind, dir));
  const knee = hip.clone().addScaledVector(dir, x).addScaledVector(pole, rise);
  const delta = (x, y, p, q) =>
    new Q().setFromUnitVectors(y.clone().sub(x).normalize(), q.clone().sub(p).normalize());
  frame.place(upper, hip, delta(c, e, hip, knee));
  frame.place(lower, knee, delta(e, d, knee, ankle));
  frame.place(tip, ankle, toe);
}
function patterns(b) {
  const moves = b.crab
    ? [
        ['Idle', 3.613, 93],
        ['Walk', 0.493, 79],
        ['Turn_Left', 0.397, 76],
        ['Turn_Right', 0.397, 76],
      ]
    : [['Idle', 4.312, 103]];
  for (const [name, time, count] of moves)
    b.add(name, time, count, (frame, u, beat) => {
      const idle = name === 'Idle',
        moving = name === 'Walk',
        turn = name === 'Turn_Left' ? -1 : name === 'Turn_Right' ? 1 : 0;
      const lean = idle ? 0.013 * sin(beat * 2) : 0.02 * cos(beat * 2);
      frame.offset('Body', moving ? 0.026 * cos(beat) : 0, lean, 0);
      frame.spin('Body', (idle ? 0.021 : 0.044) * cos(beat), 0, 0.027 * sin(beat));
      for (const l of b.legs) {
        if (idle) {
          const feel = !b.crab && l.j === 0 ? pulse(u, l.side < 0 ? 0.242 : 0.669, 0.108) : 0;
          plant(b, frame, l, l.side * 0.073 * feel, feel * 0.125);
          continue;
        }
        const phase =
          loop(u - 0.071 * Math.floor(l.j / 2) - 0.5 * ((l.j + Number(l.side > 0)) % 2) + 0.5) - 0.5;
        const span = 0.581,
          t = abs(phase) < span / 2 ? 0 : (loop(phase) - 0.5 * span) / (1 - span);
        const v = 1 - t,
          angle = t ? span * (0.5 - smooth(0, 1, t)) + (1 - span) * (t * v ** 4 - v * t ** 4) : phase;
        const h = (turn ? 0.096 : 0.131) * sin(Math.PI * t) ** 1.553;
        const reach = turn ? 0 : angle * b.extras.strideLength[0];
        plant(b, frame, l, reach, h, -turn * angle * (b.extras.turnArc ?? 0));
      }
      for (const s of sides) {
        const feeling = idle ? pulse(u, s > 0 ? 0.227 : 0.712, 0.119) : 0;
        if (b.crab) {
          frame.spin(
            'Chela' + s,
            -0.226 * feeling - 0.049 * cos(beat * 2 + s),
            s * (0.061 + 0.088 * feeling),
            s * 0.084 * sin(beat),
          );
          frame.spin('Claw' + s, -0.061 * cos(beat * 2 + s), -0.184 * s * feeling, 0.119 * s * feeling);
          frame.spin('Pincer' + s, 0.046 * sin(beat * 3 + s), 0, s * (0.184 + 0.312 * feeling));
          frame.spin('Eye' + s, 0.105 * sin(beat + s), s * 0.181 * cos(beat), s * 0.049 * feeling);
        } else {
          frame.spin('Palp' + s, 0.119 * sin(beat * 5 + s), s * 0.153 * cos(beat * 4 + s));
        }
      }
      if (!b.crab) frame.spin('Abdomen', 0.067 * sin(beat * 2), 0.049 * sin(beat));
    });
}

function pincers(b, s) {
  const { g } = b;
  const size = s > 0 ? 1.108 : 0.912;
  const neck = b.joint('Chela' + s, [s * 0.241, 0.329, 0.296], 'Body');
  const arm = b.joint('Claw' + s, [s * 0.518, 0.321, 0.548], neck);
  const hinge = b.joint('Pincer' + s, [s * 0.391, 0.223, 0.825], arm);
  const reach = (rows, key, tone, n = 13) =>
    sweep(
      g,
      rows.map(([x, y, z, w, h]) => [x * s, y, z, w * size, (h ?? w) * size]),
      key,
      tone,
      { steps: 19, n, axis: axisY, slot: 32, shine: 0.938 },
    );
  reach(
    [
      [0.219, 0.346, 0.314, 0.057],
      [0.408, 0.339, 0.399, 0.083],
      [0.557, 0.336, 0.449, 0.093],
      [0.581, 0.338, 0.506, 0.09],
      [0.494, 0.319, 0.572, 0.079],
    ],
    neck,
    (u, a) => dye(tobacco, red, 0.834 * u),
  );
  const washRed = (t, a) => dye(red, scarlet, 0.438 + 0.321 * cos(a) + 0.219 * sin(11 * t));
  reach(
    [
      [0.547, 0.342, 0.481, 0.06],
      [0.571, 0.351, 0.604, 0.151, 0.125],
      [0.515, 0.327, 0.724, 0.174, 0.143],
      [0.419, 0.285, 0.799, 0.137, 0.118],
      [0.295, 0.267, 0.829, 0.089, 0.096],
      [0.239, 0.247, 0.838, 0.043],
    ],
    arm,
    washRed,
    18,
  );
  const tip = (t, a) => dye(washRed(t, a), porcelain, smooth(0.204, 0.948, t));
  reach(
    [
      [0.38, 0.296, 0.799, 0.103, 0.074],
      [0.301, 0.322, 0.859, 0.079, 0.053],
      [0.213, 0.294, 0.873, 0.056, 0.051],
      [0.146, 0.253, 0.907, 0.038, 0.037],
      [0.103, 0.208, 0.936, 0.009],
    ],
    arm,
    tip,
  );
  reach(
    [
      [0.429, 0.224, 0.764, 0.058],
      [0.347, 0.183, 0.838, 0.062, 0.067],
      [0.254, 0.148, 0.862, 0.045, 0.05],
      [0.177, 0.151, 0.896, 0.028, 0.029],
      [0.114, 0.189, 0.938, 0.003],
    ],
    hinge,
    tip,
  );
  for (let i = 0; i < 3; i++) {
    const x = 0.211 + 0.051 * i,
      z = 0.889 - 0.018 * i;
    const tooth = [
      [x, 0.249 + 0.009 * i, z, 0.022],
      [x - 0.014, 0.215 + 0.016 * i, z + 0.001, 0.003],
    ];
    reach(tooth, arm, i === 0 ? porcelain : rgb(0xffb788), 7);
    reach(
      [
        [x, 0.161 + 0.012 * i, z, 0.019],
        [x - 0.012, 0.19 + 0.01 * i, z, 0.004],
      ],
      hinge,
      i === 0 ? porcelain : rgb(0xffb788),
      7,
    );
  }
}
function crab(b) {
  const { g } = b;
  const rows = [
    [0.218, 0.118, 0.169, -0.051],
    [0.268, 0.361, 0.316, -0.028],
    [0.367, 0.46, 0.407, -0.012],
    [0.448, 0.493, 0.429, 0],
    [0.48, 0.497, 0.432, 0],
    [0.523, 0.438, 0.386, -0.011],
    [0.611, 0.313, 0.304, -0.024],
    [0.655, 0.076, 0.087, -0.051],
  ];
  loft(g, 23, 48, (t) => {
    const [y, w, h, z] = spline(rows, t);
    const center = new V(0, y, z);
    return {
      center,
      rim: (a) => {
        const x = Math.sign(cos(a)) * abs(cos(a)) ** 0.772,
          v = Math.sign(sin(a)) * abs(sin(a)) ** 0.778;
        const u = abs(x);
        const ear = smooth(0.689, 0.923, u) * smooth(0.234, 0.778, t);
        const serration = sin(v * 27) * 0.019 * ear;
        const point = new V(x * (w + serration), y + 0.019 * cos(a * 4) * sin(t * 3.14), z + h * v);
        let color = dye(ink, tobacco, smooth(0.36, 0.922, t));
        const edge = smooth(0.115, 0.009, abs(t - 0.56));
        color = dye(color, scarlet, 0.689 * edge);
        color = dye(color, nut, 0.678 * smooth(0.816, 0.944, t));
        color = dye(color, porcelain, smooth(0.32, 0.121, t) * 0.813);
        return { point, skin: 'Body', color, uv: [point.x, point.z], finish: [32, 0.948] };
      },
    };
  });
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const p = [s * (0.465 - 0.017 * abs(1.8 - j)), 0.459, 0.292 - 0.122 * j];
      const a = p.slice();
      sweep(
        g,
        [
          [...a, 0.049],
          [a[0] + 0.043 * s, a[1] + 0.035, a[2] - 0.021, 0.037],
          [a[0] + 0.073 * s, a[1] + 0.052, a[2] - 0.061, 0.002],
        ],
        'Body',
        (t) => dye(tobacco, scarlet, t),
        { slot: 32, n: 7, steps: 5 },
      );
    }
    const eye = b.joint('Eye' + s, [0.269 * s, 0.467, 0.321], 'Body');
    sweep(
      g,
      [
        [0.269 * s, 0.46, 0.323, 0.069],
        [0.277 * s, 0.564, 0.381, 0.044],
        [0.295 * s, 0.618, 0.409, 0.058],
      ],
      eye,
      (t) => dye(rgb(0xb14323), ink, t),
      { n: 11, steps: 7, slot: 32 },
    );
    bead(g, [s * 0.299, 0.643, 0.411], 0.077, 0.079, 0.069, eye, (u) => dye(gold, ink, u), {
      n: 13,
      steps: 9,
      slot: 32,
    });
    lens(g, [s * 0.302, 0.651, 0.446], 0.064, 0.068, 0.052, eye, [0.251 * s, 0.22, 1], {
      color: rgb(0x587476),
    });
    for (let j = 0; j < 2; j++) {
      const w = 0.081 + 0.079 * j;
      const line = [
        [s * w, 0.434, 0.378, 0.009],
        [s * w * 1.26, 0.517, 0.493, 0.007],
        [s * (w + 0.059), 0.545 - 0.023 * j, 0.628, 0.003],
        [s * (w + 0.117), 0.527 - 0.123 * j, 0.733, 0.0009],
      ];
      sweep(g, line, 'Body', (t) => dye(tobacco, gold, t), { steps: 9, n: 5 });
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.051 * i;
      bead(
        g,
        [s * (0.047 + x), 0.373 - 0.009 * i, 0.401 - 0.012 * i],
        0.031,
        0.054,
        0.041,
        'Body',
        i ? tobacco : rgb(0xb14323),
        { slot: 32, n: 7, steps: 6 },
      );
    }
    pincers(b, s);
  }
}

function orbWeaver(b) {
  const { g } = b;
  const sac = b.joint('Abdomen', [0, 0.241, -0.021], 'Body');
  loft(g, 41, 32, (t) => {
    const angle = (t - 0.5) * 3.111,
      h = cos(angle),
      w = h * 0.249;
    const center = new V(0, 0.357 - 0.094 * sin(angle), -0.298 + 0.389 * sin(angle));
    return {
      center,
      rim: (a) => {
        const v = sin(a),
          x = cos(a);
        const p = center.clone().add(new V(w * x, 0.235 * h * v, 0.009 * sin(a * 5)));
        const pale = dye(porcelain, sun, smooth(0.153, 0.875, sin(t * 23 - 0.75 * cos(6 * a))));
        return { point: p, skin: sac, color: pale, uv: [t, v], finish: [33, x] };
      },
    };
  });
  bead(
    g,
    [0, 0.272, 0.209],
    0.192,
    0.148,
    0.247,
    'Body',
    (u, a) => dye(ink, nut, 0.427 + 0.214 * cos(4 * a) * sin(u * Math.PI) + 0.301 * sin(u * 3)),
    { slot: 29, n: 22, steps: 13 },
  );
  bead(g, [0, 0.284, 0.356], 0.169, 0.114, 0.129, 'Body', (u) => dye(tobacco, nut, u), {
    slot: 0,
    n: 21,
    steps: 12,
  });
  for (const s of sides) {
    const key = b.joint('Palp' + s, [s * 0.116, 0.271, 0.344], 'Body');
    const jaw = [
      [0.05, 0.266, 0.418, 0.043],
      [0.057, 0.198, 0.448, 0.047],
      [0.049, 0.144, 0.466, 0.029],
      [0.028, 0.117, 0.462, 0.004],
    ];
    sweep(
      g,
      jaw.map(([x, ...r]) => [s * x, ...r]),
      'Body',
      (t) => dye(ink, nut, 0.677 - 0.563 * t),
      { n: 10, steps: 9, slot: 32 },
    );
    const palp = [
      [0.092, 0.275, 0.354, 0.027],
      [0.154, 0.247, 0.476, 0.031],
      [0.139, 0.194, 0.554, 0.02],
      [0.089, 0.163, 0.544, 0.026],
    ];
    sweep(
      g,
      palp.map(([x, ...r]) => [s * x, ...r]),
      key,
      (t, a) => dye(tobacco, gold, smooth(-0.657, 0.653, sin(21 * t))),
      { n: 8, steps: 13, slot: 32 },
    );
    for (const [x, y, z, size] of [
      [0.046, 0.312, 0.464, 0.045],
      [0.049, 0.362, 0.419, 0.025],
      [0.113, 0.33, 0.431, 0.023],
      [0.14, 0.292, 0.408, 0.017],
    ]) {
      const at = new V(s * x, y, z);
      bead(g, at, size * 1.122, size * 1.109, size * 0.927, 'Body', gold, { slot: 32, steps: 6, n: 9 });
      lens(
        g,
        at.clone().add(new V(0.004 * s, 0.003, 0.015)),
        size,
        size,
        size * 0.991,
        'Body',
        [s * x * 3, 0.25, 1],
        { n: 11, steps: 8 },
      );
    }
  }
}
export function makeCrawler(id) {
  const solid = id === 'crab',
    b = new Fauna(
      id,
      solid ? [0, 0.329, 0] : [0, 0.259, 0.11],
      solid ? { strideLength: [0.948, 0.948], turnArc: 0.187 } : {},
    );
  b.crab = solid;
  b.legs = [];
  if (solid) crab(b);
  else orbWeaver(b);
  legs(b);
  patterns(b);
  return b;
}
