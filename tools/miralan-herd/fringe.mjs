import { spline, loft, sweep, dye, wash, mix, sin, cos, smooth, sides, axisX, axisZ } from './carve.mjs';
import { tailShape, neckSkin } from './anatomy.mjs';

function tail(g, b) {
  const { horse, base, ink, boot, umber } = b;
  const rows = horse
    ? [[0.082], [0.099], [0.085], [0.077], [0.078], [0.076], [0.067], [0.022]]
    : [[0.047], [0.036], [0.023], [0.022], [0.021], [0.031], [0.049], [0.032], [0.002]];
  loft(g, 36, 18, (t) => {
    const { p: center, skin } = tailShape(b, t),
      along = tailShape(b, t + 0.008)
        .p.sub(tailShape(b, t - 0.008).p)
        .normalize();
    const cross = axisX.clone().cross(along).normalize(),
      [r] = spline(rows, t);
    return {
      center,
      rim: (a) => {
        const y = sin(a),
          x = cos(a);
        const v = 1 + 0.043 * sin(6 * a - 9 * t) + 0.047 * cos(3 * a + t * 4);
        const point = center
          .clone()
          .addScaledVector(axisX, x * r * v)
          .addScaledVector(cross, y * r * v * 0.96);
        let color;
        if (horse) {
          color = dye(ink, umber, 0.42 + 0.236 * x + 0.23 * t + 0.141 * sin(3 * a));
        } else color = dye(base, boot, smooth(0.502, 0.715, t + 0.054 * sin(5 * a)));
        return { point, color, skin, uv: [t * 1.43, (x + 0.147 * y) * 0.117], finish: [13, 1] };
      },
    };
  });
  const n = horse ? 19 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996,
      start = horse ? 0.019 + 0.067 * (i % 4) : 0.56 + 0.006 * (i % 4);
    const to = 0.962 + 0.049 * cos(2.621 * i);
    const sample = (t) => mix(start, to, t);
    const path = [];
    for (let j = 0; j <= 6; j++) {
      const u = j / 6,
        t = sample(u),
        phi = a + 0.335 * sin(7 * t + i * 0.423);
      const { p } = tailShape(b, t);
      const along = tailShape(b, t + 0.012)
        .p.sub(tailShape(b, t - 0.012).p)
        .normalize();
      const cross = axisX.clone().cross(along);
      const envelope = smooth(0, 0.574, u) + 0.065 * cos(12 * t - i * 0.53);
      const len = horse ? 0.039 + 0.048 * envelope : 0.013 + 0.019 * envelope;
      p.addScaledVector(axisX, cos(phi) * len).addScaledVector(cross, sin(phi) * len);
      p.z -= (horse ? 0.121 : 0.029) * u * u * (0.62 + 0.605 * cos(i));
      p.y -= horse ? 0.036 * u * u : 0;
      const width = (horse ? 0.033 : 0.016) * (0.681 + 0.367 * sin(3.37 * u)) * smooth(1.076, 0.429, u);
      path.push([...p.toArray(), width, width * 0.72]);
    }
    const binding = (_, u) => tailShape(b, sample(u)).skin;
    sweep(
      g,
      path,
      binding,
      (u, s) => {
        return wash(dye(ink, umber, 0.47 + 0.32 * cos(2.21 * i)), 0.776 + 0.317 * u + 0.133 * sin(s));
      },
      { steps: 10, n: 6, slot: 13, hair: i * 0.026 + 0.01, shine: 0.64 },
    );
  }
}

function forelock(g, b) {
  const { horse, ink, umber } = b;
  for (let i = 0; i < (horse ? 21 : 12); i++) {
    const t = i / (horse ? 20 : 11),
      x = (t - 0.5) * 0.091;
    const sweepTo = (horse ? -0.034 : 0.053) * (0.832 + 0.399 * cos(3 * t + 0.6));
    const ends =
      (horse ? 0.111 : 0.091) + 0.028 * sin(5 * t + 0.656) + 0.012 * cos(21 * t) + 0.013 * sin(i * 2.45);
    const c = 0.004;
    const w = (horse ? 0.014 : 0.019) * (0.64 + 0.32 * cos(i * 4.785));
    const h = 0.137 - 0.753 * x * x + 0.007 * sin(t * 19);
    const rows = [
      [x, 0.075, -0.076 + c, w, 0.022],
      [x * 0.846, h + 0.032, -0.03 + c, w * 1.45, 0.022],
      [x - 0.012, h + 0.034, 0.026 + c, w * 1.49, 0.021],
      [x + 0.36 * sweepTo, h + 0.025, 0.076 + c, w * 1.22, 0.015],
      [x + 0.88 * sweepTo, h + 0.015 - 2.009 * (x + sweepTo) ** 2, ends * 0.841 + c, w * 0.636, 0.008],
      [x + sweepTo, h - 0.001 - 2.77 * (x + sweepTo) ** 2, ends + c, 0.0006, 0.0006],
    ];
    const path = rows.map(([x, y, z, a, d]) => [...b.skull(x, y, z).toArray(), a, d]);
    const color = dye(ink, umber, 0.319 + 0.315 * cos(5 * i));
    sweep(g, path, 'Head', (u, a) => wash(color, 0.864 + 0.212 * u + 0.117 * sin(a)), {
      n: 6,
      steps: 11,
      slot: 13,
      hair: i * 0.032 + 0.01,
    });
  }
}

function mane(g, b) {
  const { horse, ass, ink, umber, shadow } = b;
  if (!horse && !ass) return;
  forelock(g, b);
  const contour = horse
    ? [
        [0, 1.333, 0.029],
        [0, 1.413, 0.174],
        [0, 1.538, 0.322],
        [0, 1.629, 0.463],
        [0, 1.677, 0.581],
        [0, 1.684, 0.674],
      ]
    : [
        [0, 1.257, 0.008],
        [0, 1.354, 0.157],
        [0, 1.422, 0.296],
        [0, 1.493, 0.449],
        [0, 1.538, 0.564],
        [0, 1.522, 0.687],
      ];
  const skin = (p) => neckSkin(b, p);
  const core = contour.map(([x, y, z], i) => [x, y, z, i === 0 ? 0.018 : 0.054, ass ? 0.074 : 0.078]);
  sweep(g, core, skin, ink, { steps: 24, n: 12, slot: 13, hair: 0.3 });
  if (ass) {
    const brush = contour.map(([x, y, z], i) => [
      x,
      y + (i === 0 ? 0.006 : 0.036),
      z - 0.024,
      i === 0 ? 0.013 : 0.031,
      i === 0 ? 0.041 : 0.071,
    ]);
    sweep(g, brush, skin, ink, { steps: 26, n: 9, slot: 13, hair: 0.2 });
  }
  const groups = ass ? 48 : 45;
  for (let i = 0; i < groups; i++) {
    const s = ass ? (i % 2 ? 1 : -1) : i % 5 === 1 ? -1 : 1;
    const t = (i + 0.393 * cos(i * 8.39)) / groups;
    const [x, y, z] = spline(contour, t);
    const width = (ass ? 0.027 : 0.038) * (0.843 + 0.228 * cos(i * 3.561));
    const color = dye(ink, umber, 0.301 + 0.289 * cos(i * 5.38));
    const dyeLock = (t, a) => wash(color, 0.806 + 0.295 * t + 0.107 * sin(a * 2));
    if (ass) {
      const height = 0.102 + 0.014 * sin(t * 24) + 0.007 * sin(i * 7.4);
      const path = [
        [0.005 * s, y - 0.033, z, 0.022, width],
        [0.021 * s, y + 0.024, z - 0.017, 0.022, width],
        [0.032 * s, y + height * 0.809, z - 0.055, 0.011, width * 0.691],
        [0.033 * s, y + height, z - 0.068, 0.0019, 0.002],
      ];
      sweep(g, path, skin, dyeLock, { steps: 6, n: 5, slot: 13, hair: t * 0.661, axis: axisZ });
    } else {
      const depth = 0.564 + 0.419 * sin(t * 3.26);
      const h = (0.237 + 0.065 * cos(i * 3.066) + 0.024 * sin(i * 5.17)) * depth * (s < 0 ? 0.69 : 1);
      const l = 0.136 + 0.044 * sin(t * 6.58) + 0.012 * sin(i * 4.487);
      const volume = 0.165 + 0.019 * cos(i * 5.21) + 0.037 * sin(t * 4.019);
      const end = volume + 0.036 * sin(t * 2.971);
      const path = [
        [0, y - 0.058, z, 0.035, 0.044],
        [s * 0.027, y + 0.029, z - 0.013, width, 0.061],
        [s * 0.076, y + 0.04, z - 0.032, width, 0.044],
        [s * 0.121, y + 0.001, z - 0.071, width, 0.025],
        [s * volume * 0.91, y - h * 0.361, z - l * 0.732, width * 0.792, 0.018],
        [s * volume, y - h * 0.714, z - l * 0.806, width * 0.615, 0.013],
        [s * end, y - h * 0.932, z - l, width * 0.317, 0.009],
        [s * (end + 0.015), y - h, z - l - 0.026, 0.001, 0.001],
      ];
      sweep(g, path, skin, dyeLock, { steps: 17, n: 6, axis: axisZ, slot: 13, hair: t * 0.83 });
    }
  }
}

function ruff(g, b) {
  const { base, honey, cream, shadow, ink, skull } = b;
  for (const s of sides) {
    for (let i = 0; i < 12; i++) {
      const t = i / 11,
        x = s * (0.042 + 0.13 * t),
        d = 1 - t * t * 0.41;
      const origin = 0.811 - 0.144 * t * t,
        r = 0.036 - 0.012 * t,
        u = 0.053 * sin(i * 3.41);
      const path = [
        [x, 1.096, origin - 0.02, r],
        [x * 1.05, 1.004, origin + 0.039 * d, r * 1.22],
        [x * 1.1, 0.912, origin + 0.032 * d, r],
        [x * 1.112, 0.842 + 0.055 * t, origin + 0.011 * d, r * 0.747],
        [x * 1.13, 0.778 + 0.052 * t + 0.024 * sin(i * 7.14), origin - 0.016, 0.001],
      ];
      sweep(
        g,
        path,
        (p) => neckSkin(b, p),
        (v, a) => wash(dye(cream, honey, smooth(0.34, 1.55, t) * 0.883), 0.921 + 0.061 * cos(a) + u),
        { slot: 0, n: 6, steps: 8, hair: 0.037 * i + 0.04, shine: 0.52 },
      );
    }
  }
}
export function grooming(g, b) {
  if (!b.fox) tail(g, b);
  mane(g, b);
  if (b.fox) ruff(g, b);
}
