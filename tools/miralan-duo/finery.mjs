import { sin, cos, PI, clamp, mix, sides } from './forms.mjs';
import { loom } from './silk-and-jade.mjs';

// The overpanel, welt and piping share one cloth surface so that all
// three follow the same thigh and waist weights as the underlying hem.
export function addFinery(g, f, rim, hem, torso) {
  const side = f ? 1 : -1;
  g.part('Overpanel');
  const panel = (u, v, depth = 0) => {
    const a = side * (mix(0.099, 1.278, u) + 0.177 * (1 - v) - 0.056 * v * v);
    const point = f ? 0.6 : 0.394;
    const low = (f ? 0.558 : 0.573) + 0.226 * Math.abs(u - point) + 0.087 * u;
    const y = mix(low, 1.145, v);
    const q = rim(y, a, -0.026 - 0.036 * (1 - v) * sin(PI * u));
    const flare = (1 - v) ** 2,
      pleat = 0.016 * cos(4 * PI * u) * (1 - v);
    const radius = depth + pleat + 0.022 * flare;
    return [q[0] + sin(a) * radius, q[1] + 0.021 * sin(PI * v), q[2] + cos(a) * radius];
  };
  // Smooth lining on the reverse and an ink-coloured face.
  const cloth = (color, kind, x0, x1, y0, y1, depth, reverse = false) => {
    const cols = Math.max(2, Math.round(32 * (x1 - x0))),
      rows = Math.max(2, Math.round(21 * (y1 - y0)));
    g.surface(kind, () =>
      g.skin(
        color,
        hem,
        rows + 1,
        cols,
        (j, a, k) => {
          const u = mix(x0, x1, k / cols),
            v = mix(y0, y1, j / rows);
          return [...panel(u, v, depth), 1 - v, u];
        },
        false,
        false,
        side < 0 !== reverse,
      ),
    );
  };
  cloth(f ? 'wine' : 'midnight', 'scrollwork', 0, 1, 0, 1, 0);
  cloth(f ? 'damson' : 'tide', 'linen', 0, 1, 0, 1, -0.009, true);
  for (const [lo, hi] of [
    [0, 0.024],
    [0.976, 1],
  ])
    cloth('gold', 'gilt', lo, hi, 0, 1, 0.004);
  cloth(f ? 'coral' : 'teal', 'silk', 0, 1, 0.022, 0.099, 0.003);
  for (const [lo, hi] of [
    [0, 0.021],
    [0.096, 0.105],
    [0.134, 0.141],
  ])
    cloth('sun', 'gilt', 0, 1, lo, hi, 0.005);
  const line = (color, coords) =>
    g.sweep(
      color,
      hem,
      coords.map(([u, v, w]) => [...panel(u, v, 0.011), w, w * 0.65]),
      [1, 0, 0],
      7,
    );
  const c = f ? 0.6 : 0.394;
  for (const dir of sides) {
    line('gold', [
      [c, 0.172, 0.002],
      [c + dir * 0.158, 0.224, 0.008],
      [c + dir * 0.256, 0.344, 0.004],
      [c + dir * 0.32, 0.505, 0.001],
    ]);
    line(f ? 'peach' : 'mint', [
      [c, 0.208, 0.003],
      [c + dir * 0.079, 0.249, 0.022],
      [c + dir * 0.158, 0.351, 0.009],
      [c + dir * 0.131, 0.451, 0.001],
    ]);
    line('sun', [
      [c + dir * 0.158, 0.272, 0.002],
      [c + dir * 0.241, 0.32, 0.012],
      [c + dir * 0.314, 0.41, 0.001],
    ]);
  }
  line('gold', [
    [c, 0.187, 0.004],
    [c, 0.304, 0.009],
    [c, 0.489, 0.001],
  ]);
  const [x, y, z] = panel(c, 0.294, 0.019);
  g.gem(hem, x, y, z, 0.034, f ? 'rose' : 'jade', 'sun', side * 0.702);
  // Two crossed jacquard bands tucked under the existing belt.
  g.part('Sash');
  const band = (s, a, t) => {
    const h = mix(1.265, (f ? 1.438 : 1.402) + 0.053 * s * sin(a + 0.18) - 0.017 * cos(2 * a), t);
    const k = clamp((h - 1.304) / 0.153);
    const w = mix(.335, .325, k) + s * .006;
    return [
      w * sin(a),
      h,
      (mix(.254,.252, k) + .006 * s) * cos(a) - 0.022,
    ];
  };
  for (const s of sides) {
    const layer = (key, kind, low, high, depth) =>
      g.surface(kind, () =>
        loom(g, key, 5, 64, 8, (j, a) => {
          const p = band(s, a, mix(low, high, j / 4));
          p[0] += sin(a) * depth;
          p[2] += cos(a) * depth;
          return p;
        }, torso),
      );
    layer(f ? (s > 0 ? 'wine' : 'coral') : s > 0 ? 'tide' : 'teal', 'jacquard', 0, 1, 0);
    layer('gold', 'gilt', 0.941, 1, 0.004);
  }
  // Gold links and a curved cord around the belt buckle.
  for (const s of sides) {
    const cord = (a) => [
      s * 0.376 * sin(a),
      1.227 + 0.029 * cos(5 * a) - 0.032 * sin(2 * a),
      0.292 * cos(a) - 0.019,
      0.0065,
    ];
    g.sweep('sun', torso, [0.245, 0.39, 0.54, 0.729, 0.92, 1.12, 1.38, 1.56].map(cord), [0, 1, 0], 8);
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = cord(0.73 + 0.163 * i);
      g.ball(i === 0 ? 'gold' : 'cream', torso, x, y, z, 0.013, 0.012, 0.013, 0, 8, 5);
    }
  }
}

// Rolled leather around the wrist with a jacquard face and a jade stud.
// Every edge of the binding sits on its neighbour's ring, including the
// turned-in ends, so that steep grazing views show the lining.
export function bracer(g, f, s, lower) {
  g.part('Bracers');
  const profile = [
    [1.028, 0.092], [1.017, 0.122], [1.028, 0.128],
    [1.039, 0.13], [1.047, 0.133], [1.055, 0.13],
    [1.061, 0.126], [1.098, 0.119], [1.151, 0.109], [1.176, 0.105],
    [1.182, 0.108], [1.191, 0.109], [1.196, 0.106],
    [1.21, 0.102], [1.232, 0.101], [1.236, 0.103],
    [1.244, 0.102], [1.249, 0.098], [1.251, 0.076], [1.245, 0.064],
  ];
  for (const [from, to, color, kind] of [
    [0, 3, 'leather', 'hide'], [3, 5, 'gold', 'gilt'], [5, 6, 'bronze', 'gilt'],
    [6, 9, f ? 'wine' : 'tide', 'jacquard'], [9, 10, 'bronze', 'gilt'],
    [10, 12, 'sun', 'gilt'], [12, 14, 'cuff', 'hide'], [14, 17, 'gold', 'gilt'],
    [17, 19, 'leather', 'hide'],
  ]) {
    g.surface(kind, () => loom(g, color, to - from + 1, 32, 4, (j, a) => {
      const [u, r] = profile[from + j];
      return [s * u, 1.87 + r * sin(a), -0.025 + r * cos(a)];
    }, lower, s > 0));
  }
  g.gem(lower, s * 1.117, 1.87, 0.089, 0.043, f ? 'jade' : 'saffron', 'gold', 0.188 * s);
  for (const k of sides) {
    const point = (u, t, width) => {
      const a = t * k, r = 0.13 - 0.182 * (u - 1.061);
      return [s * u, 1.87 + r * sin(a), -0.025 + r * cos(a), width, width * 0.55];
    };
    g.sweep('sun', lower, [
      point(1.125, 0.35, 0.003), point(1.146, 0.583, 0.008),
      point(1.139, 0.823, 0.005), point(1.084, 1.247, 0.001),
    ], [1, 0, 0], 8);
    g.sweep(f ? 'peach' : 'mint', lower, [
      point(1.11, 0.35, 0.003), point(1.103, 0.614, 0.013),
      point(1.111, 0.877, 0.001),
    ], [1, 0, 0], 8);
  }
}

// An asymmetric shoulder guard for the mapmaker, petal sleeves for the
// colourist. The two cuts use the sleeve's own blend into the clavicle.
export function addSleeve(g, f, s, arm) {
  if (!f && s > 0) return;
  g.part('Epaulet');
  function edge(t, a) {
    const petal = f ? 0.035 * cos(5 * a + 0.14) : 0.025 * cos(3 * a);
    const u = mix(0.324, 0.513 + 0.069 * sin(a) + petal, t);
    const r = 0.183 + 0.032 * sin(PI * t * 0.84) + 0.004 * cos(5 * a);
    return [s * u, 1.87 + sin(a) * r, -0.025 + cos(a) * r];
  }
  const row = (key, kind, l, h, extra = 0) =>
    g.surface(kind, () =>
      loom(g, key, 7, 48, 8, (j, a) => {
        const t = mix(l, h, j / 6);
        const p = edge(t, a);
        p[1] += extra * sin(a);
        p[2] += extra * cos(a);
        return p;
      }, arm, s > 0),
    );
  row(f ? 'coral' : 'tide', 'jacquard', 0, 1);
  row('gold', 'gilt', 0.886, 0.939, 0.003);
  row(f ? 'wine' : 'teal', 'silk', 0.945, 1, 0.003);
  row('sun', 'gilt', 0.205, 0.231, 0.004);
  const anchor = edge(0.58, 0.025);
  g.gem(arm, ...anchor, 0.047, f ? 'jade' : 'saffron', 'sun', s * 0.086);
  for (const d of sides) {
    const p = (t, a, width) => {
      const [x, y, z] = edge(t, a * d);
      return [x, y, z + 0.004, width];
    };
    g.sweep(
      'gold',
      arm,
      [p(0.548, 0.33, 0.003), p(0.431, 0.55, 0.008), p(0.398, 0.91, 0.004), p(0.604, 1.233, 0.001)],
      [1, 0, 0],
      8,
    );
  }
}
