// The lantern keeper, a small spirit of the ruins. The face is real
// curved porcelain, with the pigment under the glaze. A second chain
// carries the heavy lamp from the handle, below the floating sleeve.
import {
  V,
  axisX,
  axisY,
  axisZ,
  xyz,
  loft,
  sweep,
  bead,
  spline,
  weights,
  mix,
  smooth,
  dye,
  rgb,
  sides,
  cos,
  sin,
  abs,
  hypot,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna, rotate, pulse, arc } from './rig.mjs';
import { ink, amber, gold, honey, jade, deep, red, pearl, brass, rim, setting, charm } from './charm.mjs';
import { silk, stations } from './veils.mjs';

export const keepers = ['ruinGhost'];
const head = 'Head',
  body = 'Body',
  lamp = 'Lamp';
const indigo = rgb(0x181a34),
  lilac = rgb(0x6971a1),
  glaze = rgb(0xfff5e7),
  vermillion = rgb(0xc91f36);
const sea = rgb(0x126591),
  lazuli = rgb(0x223566),
  turquoise = rgb(0x32c7c5),
  sun = rgb(0xff8d1d);
const shade = rgb(0x251425),
  strap = rgb(0x992032),
  ash = rgb(0x554170);

function mask(b) {
  const { g } = b;
  b.joint(head, [0, 0.841, 0.062], body);
  const bins = [
    [0.703, 0.027, 0.039, 0.341],
    [0.747, 0.114, 0.079, 0.306],
    [0.831, 0.227, 0.148, 0.23],
    [0.953, 0.329, 0.197, 0.149],
    [1.064, 0.342, 0.204, 0.108],
    [1.172, 0.306, 0.18, 0.089],
    [1.246, 0.187, 0.126, 0.078],
    [1.293, 0.059, 0.061, 0.069],
    [1.299, 0.008, 0.009, 0.065],
  ];
  loft(g, 52, 76, (t) => {
    const [y, w, d, z] = spline(bins, t);
    return {
      center: new V(0, y, z),
      rim: (a) => {
        const x = cos(a),
          v = sin(a),
          q = abs(w * x);
        const ridge = smooth(0.16, 0.011, q) * arc(y, 0.779, 0.871, 0.934, 1.085) * 0.094;
        const socket =
          0.047 * smooth(1.15, 0.034, hypot((q - 0.161) / 0.154, (y - 0.97 - (q - 0.161) * 0.257) / 0.088));
        const cheek = 0.041 * smooth(1.12, 0.087, hypot((q - 0.19) / 0.111, (y - 0.881) / 0.071));
        const point = new V(x * w, y, z + d * v + (ridge + cheek - socket) * smooth(0.012, 0.676, v));
        const tone = dye(glaze, pearl, smooth(0.531, 0.081, v));
        return { point, skin: head, color: tone, uv: [point.x, y], finish: [55, v >= 0 ? 1 : -1] };
      },
    };
  });
  for (const s of sides) {
    const ear = [
      [0.183, 1.068, 0.053, 0.118, 0.079],
      [0.243, 1.167, 0.061, 0.121, 0.083],
      [0.303, 1.298, 0.043, 0.084, 0.053],
      [0.352, 1.396, 0.047, 0.043, 0.034],
      [0.398, 1.479, 0.108, 0.004, 0.004],
    ];
    sweep(
      g,
      ear.map(([x, ...q]) => [x * s, ...q]),
      head,
      (u, a, p) => {
        const v = smooth(0.076, 0.139, p.z);
        return dye(dye(glaze, vermillion, v), amber, smooth(0.764, 0.913, u));
      },
      { slot: 40, steps: 24, n: 16, axis: axisX },
    );
    const insert = [
      [0.242, 1.146, 0.128, 0.044, 0.014],
      [0.282, 1.212, 0.124, 0.063, 0.021],
      [0.318, 1.313, 0.094, 0.036, 0.017],
      [0.359, 1.394, 0.078, 0.002, 0.005],
    ];
    sweep(
      g,
      insert.map(([x, ...q]) => [x * s, ...q]),
      head,
      (t) => dye(vermillion, strap, t),
      { n: 13, steps: 15, axis: axisX, slot: 15, shine: 0.372 },
    );
    const pendant = b.joint('Ear' + s, [s * 0.334, 0.942, 0.025], head);
    const normal = [s * 0.65, 0.092, 0.813];
    setting(g, [s * 0.337, 0.973, 0.033], normal, 0.059, 0.059, 0.046, head, jade, { rim: 0.011 });
    const rows = [
      [0.339, 0.949, 0.041, 0.01],
      [0.386, 0.877, 0.047, 0.011],
      [0.368, 0.802, 0.057, 0.01],
      [0.397, 0.749, 0.064, 0.009],
    ];
    sweep(
      g,
      rows.map(([x, ...q]) => [x * s, ...q]),
      pendant,
      red,
      { slot: 15, steps: 13, n: 6 },
    );
    bead(g, [s * 0.39, 0.838, 0.052], 0.02, 0.022, 0.017, pendant, honey, { slot: 15 });
    const gem = [0.396 * s, 0.737, 0.061];
    rim(g, gem, axisZ, 0.038, 0.011, pendant, gold, { ellipse: 0.846 });
    setting(g, gem, axisZ, 0.013, 0.031, 0.016, pendant, jade, { rim: false, n: 8 });
    const tassel = b.joint('Tassel' + s, [s * 0.397, 0.704, 0.063], pendant);
    for (let i = 0; i < 3; i++) {
      const stem = [
        [0.396, 0.716, 0.062, 0.016],
        [0.411, 0.681, 0.068 + 0.013 * i, 0.016],
        [0.403 + 0.018 * i, 0.609 + 0.015 * i, 0.041 + 0.01 * i, 0.008],
      ];
      sweep(
        g,
        stem.map(([x, ...q]) => [x * s, ...q]),
        tassel,
        i === 2 ? amber : vermillion,
        { steps: 9, n: 6, slot: 13, hair: 0.022 },
      );
    }
  }
  // A ceramic flame and one small blue cabochon at the hairline.
  setting(g, [0, 1.193, 0.253], [0, 0.442, 0.913], 0.031, 0.047, 0.016, head, sea, { rim: 0.009 });
  const cowl = [
    [0.642, 0.096, -0.079],
    [0.696, 0.287, -0.059],
    [0.848, 0.382, -0.019],
    [1.038, 0.363, -0.04],
    [1.221, 0.321, -0.081],
    [1.312, 0.242, -0.058],
    [1.338, 0.138, -0.002],
    [1.301, 0.028, 0.079],
  ];
  loft(g, 31, 49, (t) => {
    const [y, w, z] = spline(cowl, t),
      center = new V(0, y, z);
    return {
      center,
      rim: (a) => {
        const r = w * (1 + 0.041 * cos(9 * a + 0.46 * t)),
          v = sin(a);
        const p = new V(r * cos(a), y + 0.009 * sin(7 * a), z + r * (v < 0 ? 1 : 0.419) * v);
        const color = dye(indigo, lazuli, 0.635 + 0.179 * sin(5 * a + t * 8.19));
        return { point: p, color, skin: head, uv: [a / tau, t], finish: [59, 1] };
      },
    };
  });
  const stud = [0, 0.984, -0.406];
  setting(g, stud, [0, 0, -1], 0.055, 0.053, 0.043, head, jade, { rim: 0.009, n: 19 });
  rim(g, [0, 0.984, -0.416], [0, 0, -1], 0.03, 0.005, head, honey, { m: 17, n: 6 });
  bead(g, [0, 0.984, -0.449], 0.009, 0.009, 0.007, head, gold, { slot: 15, n: 9, steps: 5 });
}

function gown(b) {
  const { g } = b;
  const hem = b.joint('Hem', [0, 0.432, -0.044], body);
  const skirts = [
    [0.717, 0.166, 0.04],
    [0.673, 0.243, 0.035],
    [0.592, 0.221, 0.057],
    [0.516, 0.194, 0.028],
    [0.423, 0.214, 0.012],
    [0.264, 0.259, -0.083],
    [0.112, 0.31, -0.152],
    [-0.028, 0.337, -0.243],
  ];
  loft(
    g,
    38,
    56,
    (t) => {
      const [y, w, z] = spline(skirts, t);
      return {
        center: new V(0, y, z),
        rim: (a) => {
          const phase = a * 13 + 1.6 * sin(t * 4);
          const flute = 0.011 + 0.016 * t;
          const r = w + flute * cos(phase) + 0.014 * sin(a * 6);
          const point = new V(
            r * cos(a),
            y + t ** 4 * (0.051 * sin(a * 7 + 0.491) + 0.084 * sin(a)),
            z + r * 0.849 * sin(a),
          );
          const color = dye(indigo, sea, smooth(0.304, 1, t) * (0.536 + 0.431 * cos(phase)));
          const bind = weights(body, hem, smooth(0.371, 0.889, t));
          return { point, color, skin: bind, uv: [a / tau, t], finish: [56, 1] };
        },
      };
    },
    false,
  );
  // The outer mantle falls farther at the back. The inner midnight
  // layer stays visible in the opening of the parted front.
  const cloak = Array.from({ length: 6 }, (_, i) =>
    b.joint('Cloak' + i, [0, 0.633 - 0.131 * i, -0.081 - 0.191 * i], i ? 'Cloak' + (i - 1) : body),
  );
  for (const s of sides) {
    const at = (u, v) => {
      const a = mix(0.863 + 1.362 * smooth(0, 0.163, u) - 0.528 * u, Math.PI, v);
      const phase = 0.87 * u + v * 6.73;
      const r = 0.218 + 0.473 * u + (0.01 + 0.045 * smooth(0, 0.371, u)) * cos(35 * v + 1.41 * u);
      const x = s * r * sin(a);
      const y =
        0.668 - 0.697 * u + 0.169 * u * cos(phase) + 0.128 * u * u * sin(13.8 * v) + 0.037 * cos(v * 35) * u;
      const z =
        0.031 +
        (0.176 + 0.139 * smooth(0.02, 0.347, u)) * cos(a) -
        u * (0.214 + 0.884 * v) +
        0.037 * sin(phase);
      return new V(x, y, z);
    };
    silk(
      g,
      at,
      (u, v) => dye(dye(lazuli, sea, 0.526 + 0.36 * cos(5 * v)), turquoise, smooth(0.731, 0.981, u)),
      (u, v, p) => stations(cloak, u * (0.471 + 0.529 * v)),
      { u: 26, v: 42, folds: 1, rim: 0, slot: 58, edge: honey },
    );
    // Narrow scarf tails tied under the edge of the mask.
    const tip = b.joint('Sash' + s, [s * 0.138, 0.688, -0.149], body);
    const end = b.joint('SashTip' + s, [s * 0.461, 0.528, -0.539], tip);
    const ribbon = (u, v) => {
      const w = 0.093 * sin(u * 3.14) ** 0.729 + 0.013;
      return new V(
        s * (0.132 + 0.462 * sin(2.204 * u) + 0.072 * (v - 0.5)),
        0.686 - 0.083 * u + 0.099 * sin(u * 7.7) + w * (v - 0.5),
        -0.143 - 1.611 * u + 0.079 * v * u,
      );
    };
    silk(
      g,
      ribbon,
      (u, v) => dye(vermillion, red, 0.219 + 0.673 * sin(v * 5)),
      (u) => weights(tip, end, smooth(0.288, 0.791, u)),
      { u: 27, v: 6, slot: 56, folds: 0, edge: amber, rim: 0 },
    );
  }
  // Inner scarf in a double wrap. The front knot holds an engraved disc.
  for (let i = 0; i < 2; i++) {
    const rows = Array.from({ length: 36 }, (_, j) => {
      const a = (tau * j) / 35;
      return [
        cos(a) * (0.286 - 0.035 * i),
        0.691 - 0.054 * i + 0.041 * cos(a + 0.48 + i * 1.53),
        0.054 + 0.244 * sin(a),
        0.043,
      ];
    });
    sweep(g, rows, body, i ? red : strap, {
      steps: 35,
      n: 10,
      axis: axisY,
      slot: 15,
      shine: 0.244,
      cap: false,
    });
  }
  setting(g, [-0.036, 0.613, 0.329], [0, -0.173, 0.96], 0.06, 0.061, 0.029, body, jade, { rim: 0.012 });
  charm(b, 'Bell', [-0.037, 0.556, 0.326], body, 0.729);
}
function arm(b, s) {
  const { g } = b;
  const right = s === 1;
  const start = [s * 0.181, 0.531, 0.007],
    cuff = right ? [0.471, 0.532, 0.364] : [-0.46, 0.349, 0.259];
  const elbow = right ? [0.367, 0.417, 0.116] : [-0.319, 0.437, 0.069];
  const part = b.joint('Sleeve' + s, start, body);
  const hand = b.joint('Hand' + s, cuff, part);
  const rows = [start, elbow, cuff];
  // Trace the outer sleeve, roll over the bound edge and return all the
  // way to the elbow. The cuff is hollow, even looking up the tube.
  loft(g, 39, 36, (t, i) => {
    const inside = i > 27;
    const u = i < 27 ? i / 27 : 1 - (0.482 * (i - 27)) / 12;
    const f = smooth(0.153, 0.973, u),
      at = xyz(spline(rows, u));
    const center = at.clone().add(new V(0, -0.112 * f, -0.044 * f));
    return {
      center,
      rim: (a) => {
        const v = sin(a),
          k = cos(a);
        const flutter = 0.011 * cos(a * 7 + u) + 0.006 * sin(a * 9 - u);
        const hem = inside ? 0.819 : i === 27 ? 0.949 : 1;
        const w = (0.121 + 0.043 * f + flutter) * hem;
        const r = (0.117 + 0.132 * f + flutter - 0.081 * smooth(0.461, 0.013, u)) * hem;
        const x = w * k * (1 - 0.203 * v * v);
        const point = center
          .clone()
          .add(new V(x, r * v, 0.073 * v * f - 0.032 * x * s + 0.012 * cos(3 * a) * f));
        const color = inside ? dye(ink, indigo, u) : dye(indigo, lazuli, 0.582 + 0.316 * cos(a * 6));
        return { point, skin: part, color, uv: [a / tau, u], finish: [56, inside ? -1 : 1] };
      },
    };
  });
  const base = xyz(cuff);
  const palm = base.clone().add(new V(0.054 * s, 0.049, 0.126));
  const grip = palm.clone().add(new V(0.021 * s, 0.004, 0.042));
  const wrist = base.clone().add(new V(0.017 * s, 0.016, 0.028));
  const glove = dye(indigo, ash, 0.417);
  sweep(
    g,
    [
      [...xyz(elbow).toArray(), 0.063],
      [...base.toArray(), 0.068],
      [...wrist.toArray(), 0.064],
      [...palm.toArray(), 0.074],
      [...grip.toArray(), 0.043],
    ],
    hand,
    glove,
    { slot: 56, steps: 16, n: 14, axis: axisY },
  );
  rim(g, wrist, [0.37 * s, 0.341, 0.88], 0.064, 0.011, hand, gold);
  rim(
    g,
    wrist.clone().add(new V(0.007 * s, 0.006, 0.017)),
    [0.37 * s, 0.341, 0.88],
    0.061,
    0.008,
    hand,
    jade,
    { slot: 46 },
  );
  bead(g, palm, 0.078, 0.07, 0.063, hand, glove, { slot: 56, n: 16, steps: 11 });
  for (let i = 0; i < 4; i++) {
    const h = right ? 1 : 0;
    const p = grip.clone().add(new V((i - 1.5) * 0.031 * s, 0.026 - 0.006 * abs(i - 1.5), 0));
    const digit = [
      [-0.016, 0.013, -0.053, 0.021],
      [0.009, 0.026, 0.004, 0.019],
      [0.013, 0.013, 0.043, 0.018],
      [0.014, -0.021, 0.057, 0.016],
      [0.009, -0.031 - 0.042 * (1 - h), 0.027 + 0.029 * (1 - h), 0.013],
      [0.005, -0.02 - 0.078 * (1 - h), 0.001 + 0.063 * (1 - h), 0.006],
    ];
    sweep(
      g,
      digit.map(([x, y, z, r]) => [p.x + x * s, p.y + y, p.z + z, r]),
      hand,
      (t, a) => dye(glove, ash, 0.339 + 0.197 * cos(a) + 0.19 * t),
      { n: 8, steps: 12, slot: 56, axis: axisX },
    );
  }
  const thumb = [
    [-0.06, -0.018, -0.049, 0.029],
    [-0.064, -0.023, -0.014, 0.024],
    [-0.054, -0.021, 0.019, 0.021],
    [-0.037, -0.016, 0.028, 0.011],
  ];
  sweep(
    g,
    thumb.map(([x, y, z, r]) => [grip.x + s * x, grip.y + y, grip.z + z, r]),
    hand,
    ash,
    { n: 9, steps: 9, slot: 56, axis: axisY },
  );
  return grip;
}
function lantern(b, grip) {
  const { g } = b;
  const pin = grip.clone().add(new V(0.014, 0.011, 0.014));
  b.pin = pin;
  b.joint(lamp, pin, 'Hand1');
  const p = (x, y, z) => pin.clone().add(new V(x, y, z));
  const arch = [
    [0, 0, 0, 0.012],
    [0.062, -0.037, 0, 0.011],
    [0.06, -0.099, 0, 0.01],
    [0, -0.151, 0, 0.011],
    [-0.061, -0.101, 0, 0.01],
    [-0.062, -0.039, 0, 0.01],
    [0, 0, 0, 0.012],
  ];
  sweep(
    g,
    arch.map(([x, y, z, r]) => [...p(x, y, z).toArray(), r]),
    lamp,
    gold,
    { axis: axisZ, n: 7, steps: 28, slot: 15 },
  );
  rim(g, p(0, -0.163, 0), axisX, 0.028, 0.01, lamp, brass);
  bead(g, p(0, -0.204, 0), 0.059, 0.046, 0.059, lamp, brass, { n: 14, steps: 8, slot: 15, shine: 0.914 });
  const shape = [
    [-0.229, 0.071],
    [-0.246, 0.122],
    [-0.278, 0.141],
    [-0.379, 0.146],
    [-0.478, 0.127],
    [-0.505, 0.074],
  ];
  loft(g, 21, 32, (t) => {
    const [y, r] = spline(shape, t),
      center = p(0, y, 0);
    return {
      center,
      rim: (a) => {
        const point = center.clone().add(new V(r * cos(a), 0, r * sin(a)));
        return {
          point,
          skin: lamp,
          color: dye(sun, honey, sin(t * 3.14)),
          uv: [a / tau, t],
          finish: [57, 1],
        };
      },
    };
  });
  for (const y of [-0.268, -0.479]) {
    const sign = y > -0.3 ? 1 : -1;
    const rows = [
      [0, 0.157],
      [0.014, 0.161],
      [0.024, 0.143],
      [0.029, 0.109],
      [0.052, 0.086],
      [0.077, 0.039],
      [0.092, 0.02],
    ];
    loft(g, 15, 34, (t) => {
      const [h, r] = spline(rows, t),
        center = p(0, y + h * sign, 0);
      return {
        center,
        rim: (a) => {
          const v = r * (1 + 0.036 * cos(8 * a));
          const point = center.clone().add(new V(v * cos(a), 0.011 * cos(8 * a), v * sin(a)));
          return { point, skin: lamp, color: dye(brass, gold, smooth(0.381, 0.131, t)), finish: [54, 0.74] };
        },
      };
    });
  }
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const az = (y, r, t, w) => [...p(cos(a + t) * r, y, sin(a + t) * r).toArray(), w];
    sweep(
      g,
      [
        az(-0.258, 0.142, 0, 0.016),
        az(-0.333, 0.16, 0.027, 0.009),
        az(-0.437, 0.156, 0.026, 0.009),
        az(-0.495, 0.131, 0, 0.013),
      ],
      lamp,
      brass,
      { slot: 15, n: 6, steps: 11 },
    );
    sweep(
      g,
      [az(-0.263, 0.134, 0, 0.009), az(-0.362, 0.169, 0.428, 0.006), az(-0.476, 0.14, 0, 0.008)],
      lamp,
      amber,
      { slot: 15, n: 5, steps: 9 },
    );
    bead(g, p(0.163 * cos(a), -0.364, 0.163 * sin(a)), 0.014, 0.022, 0.014, lamp, deep, {
      slot: 46,
      n: 7,
      steps: 6,
    });
  }
  const key = b.joint('Fringe', p(0, -0.554, 0), lamp);
  bead(g, p(0, -0.581, 0), 0.026, 0.031, 0.026, key, jade, { slot: 46 });
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5;
    sweep(
      g,
      [
        [...p(0.011 * cos(a), -0.594, 0.011 * sin(a)).toArray(), 0.009],
        [...p(0.019 * cos(a), -0.659, 0.019 * sin(a)).toArray(), 0.015],
        [...p(0.039 * cos(a), -0.771, 0.039 * sin(a)).toArray(), 0.004],
      ],
      key,
      i === 0 ? honey : vermillion,
      { slot: 13, n: 6, steps: 8, hair: 0.041 },
    );
  }
}

function drift(b) {
  b.add('Idle', 5.417, 156, (f, u, w) => {
    const d = sin(2 * w),
      t = cos(w);
    f.spin(body, 0.133 + 0.064 * d, -0.066 * sin(w), 0.057 * cos(2 * w));
    f.spin(head, -0.195 + 0.141 * cos(w * 2 + 0.103), 0.289 * sin(w + 0.831), -0.093 * t);
    f.spin('Hem', 0.109 + 0.078 * cos(2 * w - 0.26), 0.103 * d, 0.149 * t);
    f.spin('Bell', -0.251 + 0.102 * d, 0.142 * t, 0.191 * sin(w));
    f.size('Lids', 1, 1 - 0.978 * max(pulse(u, 0.215, 0.031), pulse(u, 0.756, 0.021)), 1);
    for (let i = 0; i < 6; i++)
      f.spin(
        'Cloak' + i,
        0.049 * sin(2 * w - 0.836 * i),
        0.052 * sin(w - 0.82 * i),
        0.028 * cos(2 * w + 0.74 * i),
      );
    for (const s of sides) {
      const angle = w * 2 + 0.642 * s;
      f.spin(
        'Ear' + s,
        -0.074 + 0.157 * cos(angle - 0.49),
        s * 0.131 * sin(angle),
        s * 0.127 + 0.111 * sin(angle - 0.68),
      );
      f.spin(
        'Tassel' + s,
        0.106 * cos(angle - 1.023),
        s * 0.072 * sin(angle - 0.611),
        0.193 * sin(angle - 0.946),
      );
      f.spin('Sash' + s, 0.082 * cos(w * 2 - 0.53 * s), s * 0.121 * sin(2 * w), 0.102 * sin(w));
      f.spin(
        'SashTip' + s,
        0.149 * cos(w * 2 - 1.531 * s),
        s * 0.147 * sin(w * 2 - 0.541),
        0.143 * sin(w - 0.318),
      );
      f.spin(
        'Sleeve' + s,
        s === 1 ? -0.121 + 0.111 * d : -0.3 + 0.241 * cos(angle),
        s === 1 ? 0.107 * s * sin(angle) : -0.132 * d,
        0.107 * s * sin(angle + 0.741),
      );
      f.spin('Hand' + s, 0.081 * cos(angle), 0.111 * sin(angle), 0.127 * d);
    }
    // A freely hanging frame. Counterrotate both arm joints so the
    // weight of the lamp stays below the handle even at maximum reach.
    f.place(
      lamp,
      null,
      rotate(-0.158 + 0.159 * sin(2 * w - 0.647), 0.386 * sin(w), 0.108 * cos(2 * w - 1.782)),
    );
    f.spin('Fringe', 0.194 * sin(2 * w - 1.067), 0.266 * sin(w * 3), 0.241 * cos(2 * w - 2.351));
  });
}
export function makeKeeper(id) {
  const b = new Fauna(id, [0, 0.612, 0.093], { modelHeight: 1.621, datum: -0.16 });
  mask(b);
  gown(b);
  arm(b, -1);
  lantern(b, arm(b, 1));
  drift(b);
  return b;
}
