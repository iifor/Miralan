import {
  V,
  xyz,
  axisZ,
  loft,
  sweep,
  bead,
  spline,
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
  max,
} from '../miralan-herd/carve.mjs';
import { Q, rotate } from './rig.mjs';
import { milk } from './fur.mjs';
const navy = rgb(0x152538),
  teal = rgb(0x136d81),
  turquoise = rgb(0x49e6dd);
const soot = rgb(0x2c3042),
  olive = rgb(0x818561),
  acid = rgb(0xffcf41),
  ruby = rgb(0xde391d);

// Each flight feather has two cambered vanes meeting at the rachis. The
// hook of the leading edge and shallow secondary notch are geometry, even
// on the underside. The comb follows the shaft in texture space.
export function feather(
  g,
  guide,
  normal,
  bind,
  tone,
  { n = 10, steps = 9, slot = 25, soft = 0.112, curvature = 0.173, asymmetry = 0.177 } = {},
) {
  const dir = xyz(normal),
    length = xyz(guide.at(-1)).distanceTo(xyz(guide[0]));
  loft(g, steps, n, (t) => {
    const row = spline(guide, t),
      mid = xyz(row),
      w = max(0.001, row[3]);
    const along = xyz(spline(guide, t + 0.02))
      .sub(xyz(spline(guide, t - 0.02)))
      .normalize();
    const across = along.clone().cross(dir).normalize();
    const up = across.clone().cross(along).normalize();
    return {
      center: mid,
      rim: (a) => {
        const u = cos(a),
          v = sin(a),
          side = u * (1 + asymmetry * u);
        const point = mid
          .clone()
          .addScaledVector(across, w * side)
          .addScaledVector(up, w * (soft * v - curvature * u * u))
          .addScaledVector(along, 0.138 * w * side * side);
        const main = typeof tone === 'function' ? tone(t, u, v, point) : tone;
        const skin = typeof bind === 'function' ? bind(t, u, v, point) : bind;
        return {
          point,
          skin,
          color: wash(main, 0.922 + 0.083 * v),
          uv: [t * length, w * u],
          finish: [slot, v],
        };
      },
    };
  });
}
export function rudder(b) {
  const { king, lei, small, penguin, g } = b;
  const side = king ? 0.116 : lei ? 0.101 : small ? 0.101 : 0.132;
  const z0 = small ? -0.269 : penguin ? -0.178 : -0.341;
  const y0 = king ? 0.437 : lei ? 0.517 : small ? 0.696 : 0.363;
  const length = lei ? 0.801 : king ? 0.534 : small ? 0.253 : 0.287;
  const count = small ? 5 : 9;
  b.joint('Tail', [0, y0, z0], 'Body');
  for (let i = 0; i < count; i++) {
    const u = (2 * i) / (count - 1) - 1,
      v = abs(u);
    const z = z0 - length * (1 - 0.235 * v * v),
      dy = small ? 0.125 : penguin ? -0.227 : lei ? -0.34 + 0.079 * v : king ? -0.224 + 0.047 * v : -0.194;
    const fill = (t, x) => {
      if (small) return dye(rgb(0xffc459), milk, 0.521 + 0.426 * t);
      if (king) return dye(navy, rgb(0x167cc8), 0.4 + 0.38 * t + 0.154 * cos(i * 3));
      if (lei)
        return dye(
          dye(olive, soot, smooth(0.145, 0.557, t)),
          rgb(0x8bb8b7),
          0.484 * smooth(0.65, 0.95, abs(x)),
        );
      return navy;
    };
    const w = small ? 0.073 : 0.042,
      guide = [
        [side * u * 0.393, y0, z0, 0.04],
        [side * u * 0.685, y0 + dy * 0.214 + 0.046 * (1 - v), mix(z0, z, 0.352), w],
        [side * u * 0.871, y0 + dy * 0.679 + 0.039 * (1 - v), mix(z0, z, 0.718), w * 0.945],
        [side * u, y0 + dy + 0.025 * (1 - v), z + 0.024, w * 0.597],
        [side * u, y0 + dy + 0.023 * (1 - v), z, 0.004],
      ];
    feather(
      g,
      guide,
      [0, 1, -0.146],
      (t) => weights('Body', 'Tail', smooth(0.024, 0.348, t)),
      fill,
      small ? { soft: 0.5, curvature: 0.16, n: 8 } : {},
    );
  }
}

function fin(b, s, name) {
  const g = b.g;
  const rows = [
    [0.244, 1.117, 0.046, 0.069, 0.047],
    [0.352, 1.036, 0.023, 0.128, 0.065],
    [0.461, 0.898, -0.058, 0.133, 0.061],
    [0.532, 0.714, -0.147, 0.116, 0.048],
    [0.569, 0.543, -0.201, 0.088, 0.034],
    [0.603, 0.401, -0.236, 0.033, 0.024],
    [0.611, 0.39, -0.24, 0.003, 0.003],
  ];
  sweep(
    g,
    rows.map(([x, ...rest]) => [x * s, ...rest]),
    (p, u) => weights('Body', name, smooth(0.016, 0.256, u)),
    (t, a, p) =>
      dye(
        navy,
        milk,
        smooth(0.29, 0.351, -s * (p.x - spline(rows, t)[0] * s) * 6.5) * smooth(0.948, 0.753, t),
      ),
    { axis: axisZ, n: 20, steps: 21, slot: 0 },
  );
}
function tuft(b, s, name) {
  const gold = rgb(0xffc846),
    butter = rgb(0xffeb91);
  const g = b.g;
  bead(
    g,
    [s * 0.253, 0.644, -0.049],
    0.091,
    0.188,
    0.291,
    name,
    (t, a) => dye(gold, butter, 0.433 + 0.412 * cos(a)),
    { n: 18, steps: 11, slot: 26 },
  );
  for (let i = 0; i < 7; i++) {
    const u = i / 6,
      y = 0.525 + u * 0.239,
      z = -0.254 - 0.143 * sin(u * 2.511);
    const guide = [
      [s * 0.272, 0.64, 0.098, 0.053],
      [s * 0.341, 0.633 + (y - 0.64) * 0.61, -0.052, 0.071],
      [s * 0.326, y + 0.013, z + 0.087, 0.049],
      [s * 0.261, y, z, 0.004],
    ];
    feather(g, guide, [s, 0.138, -0.103], name, (t) => dye(gold, milk, 0.266 + 0.61 * t), {
      steps: 7,
      n: 8,
      soft: 0.53,
      curvature: 0.233,
      slot: 0,
    });
  }
}

export function wings(b) {
  const { penguin, small, king, g } = b;
  b.fan = [];
  for (const s of sides) {
    const root = new V(
      (penguin ? 0.252 : small ? 0.218 : 0.228) * s,
      penguin ? 1.115 : small ? 0.67 : king ? 0.763 : 0.792,
      penguin ? 0.036 : small ? 0.087 : 0.129,
    );
    const name = b.joint('Wing' + s, root, 'Body');
    if (penguin) {
      fin(b, s, name);
      continue;
    }
    if (small) {
      tuft(b, s, name);
      continue;
    }
    const line = (x, y, z) => [
      s * (x - 0.019 - 0.025 * smooth(-0.021, 0.136, y) - 0.018 * smooth(-0.339, -0.696, z)),
      root.y + y - 0.032 + 0.174 * z,
      root.z + z,
    ];
    const wrist = b.joint('Wrist' + s, line(0.302, -0.089, -0.263), name);
    const shade = king ? teal : olive,
      lower = king ? navy : soot;
    bead(
      g,
      line(0.243, -0.051, -0.216),
      0.094,
      0.191,
      0.305,
      name,
      (t, a) => dye(lower, shade, 0.382 + 0.568 * t),
      { steps: 12, n: 23 },
    );
    // The long primaries close against one another in standing pose.
    // On take-off, each pivots from its own base to open the distal fan.
    for (let i = 0; i < 10; i++) {
      const u = i / 9,
        d = sin(Math.PI * u);
      const x = 0.259 + 0.036 * d + 0.014 * u,
        y = -0.155 + 0.164 * u;
      const start = line(x, y, -0.246);
      const joint = b.joint('Primary' + i + '_' + s, start, wrist);
      const reach = 0.911 + 0.117 * d - 0.28 * u * u;
      const sweep = 0.143 * u - 0.251;
      const guide = [
        [...start, 0.021],
        [...line(x + 0.021, y - 0.026, -0.369), 0.068],
        [...line(0.264 + d * 0.017, mix(y, sweep, 0.65), -reach * 0.749), 0.062],
        [...line(0.129 + d * 0.027, sweep + 0.003, -reach + 0.044), 0.042],
        [...line(0.094, sweep - 0.006, -reach), 0.0025],
      ];
      const tone = (t, v, h) => {
        if (king) {
          const edge = smooth(0.418, 0.897, s * v);
          return dye(dye(navy, rgb(0x236c9e), 0.711 * t + 0.114 * u), turquoise, 0.413 * edge);
        }
        const edge = smooth(0.121, 0.596, s * v);
        return dye(dye(soot, navy, 0.55 * t), acid, (i < 6 ? 0.922 : 0.427) * edge * smooth(0.097, 0.433, t));
      };
      b.fan.push({ s, joint, dir: xyz(guide.at(-1)).sub(xyz(start)).normalize(), u, main: true });
      feather(g, guide, [s, 0.051, -0.041], joint, tone, { steps: 12, n: 10, curvature: 0.227 });
    }
    for (let i = 0; i < 10; i++) {
      const u = i / 9,
        d = sin(Math.PI * u);
      const x = 0.234 + 0.066 * d + 0.004 * u,
        y = -0.177 + 0.298 * u;
      const start = line(x, y * 0.632, -0.137);
      const reach = 0.662 + 0.082 * d - 0.165 * u;
      const guide = [
        [...start, 0.023],
        [...line(x + 0.036, y - 0.059, -0.248), 0.069],
        [...line(x + 0.024, y - 0.091, -reach + 0.15), 0.071],
        [...line(x - 0.051, y - 0.111, -reach + 0.04), 0.042],
        [...line(x - 0.086, y - 0.097, -reach), 0.002],
      ];
      const tone = (t, v, h) => {
        if (king)
          return dye(dye(navy, teal, 0.513), rgb(0x2e9bc2), smooth(0.256, 0.86, t) * (0.663 + 0.287 * s * v));
        const patch = smooth(0.314, 0.626, t) * smooth(0.779, 0.476, u);
        return dye(dye(olive, soot, 0.812 * t), i < 2 || i === 5 ? acid : ruby, patch);
      };
      const joint = b.joint('Secondary' + i + '_' + s, start, name);
      b.fan.push({ s, joint, dir: xyz(guide.at(-1)).sub(xyz(start)).normalize(), u, main: false });
      feather(g, guide, [s, 0.212, -0.231], joint, tone, { steps: 9, n: 10 });
    }
    // Stagger the coverts like tiles. Keep the exposed tip of each one
    // proud of the next instead of laying coplanar strips on the surface.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 8 - row; i++) {
        const u = i / (7 - row),
          d = sin(Math.PI * u);
        const x = 0.279 + 0.067 * d + 0.014 * row,
          y = -0.214 + 0.347 * u;
        const start = 0.092 * row - 0.204;
        const end = start - (king ? 0.278 : 0.259) + 0.021 * u;
        const guide = [
          [...line(x - 0.068, y * 0.737 + 0.011, start), 0.016],
          [...line(x - 0.023, y * 0.906 + 0.002, mix(start, end, 0.325)), 0.056],
          [...line(x + 0.008, y - 0.019, mix(start, end, 0.687)), 0.057],
          [...line(x + 0.005, y - 0.021, mix(start, end, 0.887)), 0.037],
          [...line(x - 0.018, y - 0.024, end), 0.003],
        ];
        const tone = (t, v) => {
          if (king) {
            let tone = dye(teal, rgb(0x1e94af), 0.46 + 0.444 * t + 0.071 * row);
            tone = dye(tone, turquoise, smooth(0.652, 0.854, t) * smooth(0.754, 0.303, abs(v)) * 0.942);
            return tone;
          }
          let col = dye(rgb(0x4f5151), olive, 0.62 + 0.379 * t);
          if (row === 0 && i <= 5) col = dye(col, i === 5 || i < 2 ? acid : ruby, smooth(0.224, 0.436, t));
          if (row === 1 && i < 4) col = dye(col, i === 3 ? acid : ruby, 0.761 * smooth(0.628, 0.812, t));
          return col;
        };
        feather(
          g,
          guide,
          [s, 0.13, -0.195],
          row ? name : (t) => weights(name, wrist, smooth(0.047, 0.976, t) * 0.241),
          tone,
          { steps: 8, n: 10, soft: 0.226, curvature: 0.204 },
        );
      }
  }
}
export function foldWings(b, frame, beat, open = 0, pitch = 0) {
  for (const s of sides) {
    const f = beat + (s - 1) * 0.013;
    const sway = sin(f) * 0.054;
    const key = 'Wing' + s;
    if (b.penguin) {
      frame.spin(key, -0.082 * cos(f), s * 0.046 * sin(f), s * (sway + 0.059));
      continue;
    }
    if (b.small) {
      frame.spin(key, 0.049 * cos(f), 0.069 * s * sin(f), s * sway);
      continue;
    }
    const folded = rotate(0.024 * sin(f + 0.217), -0.039 * s * cos(f), s * 0.021 * sin(f));
    const fore = rotate(0, -s * 1.253, s * 1.503);
    const base = rotate(-pitch, 0, s * (0.891 * sin(f) + 0.05)).multiply(fore);
    frame.spin(key, folded.slerp(base, open));
    if (!open) continue;
    const flex = rotate(0.093 + 0.123 * cos(f - 0.227), s * (0.046 + 0.32 * cos(f)), 0);
    const reach = 0.106 + 0.038 * sin(f);
    const wrist = 'Wrist' + s;
    frame.offset(wrist, 0, 0.106, -reach);
    frame.spin(wrist, flex);
    for (const feather of b.fan) {
      if (feather.s !== s) continue;
      const { joint, dir, u, main } = feather;
      const spread = main ? -0.327 + 1.126 * u : 0.475 + 0.927 * u;
      const line = new V(-0.044 * s, sin(spread), -cos(spread));
      const target = new Q().setFromUnitVectors(dir, line.normalize());
      frame.spin(joint, target);
      if (main) {
        frame.offset(joint, 0, -0.018 + 0.153 * u, -0.115 + 0.086 * u);
        frame.size(joint, 1, 1, 1.127);
      } else frame.offset(joint, 0, 0.143 * u, -0.112 + 0.189 * u);
    }
  }
}
