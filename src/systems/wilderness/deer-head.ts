import { Hide, mix, smoothstep, type Ring, Z, Y, X } from './animal-hide';
import { hide } from '@/engine/render/wildlife-paint';
import { EAR, joints as bone } from './deer-bind';

const cream = 0xf5d7b2;

// Cheekbone, orbital ridge, bridge, upper lip and chin. Blend only the lower
// jaw into the chewing movement so that the corners of the mouth stay closed.
function cranium(stag: boolean): Ring[] {
  const k = stag ? 1 : 1.028;
  const path: Ring[] = [
    [0, 0.018, -0.119, 0, 0],
    [0, 0.024, -0.108, 0.053, 0.062],
    [0, 0.027, -0.082, 0.091, 0.102],
    [0, 0.027, -0.054, 0.113, 0.122],
    [0, 0.025, -0.018, 0.127, 0.138],
    [0, 0.019, 0.023, 0.134, 0.149],
    [0, 0.013, 0.052, 0.135, 0.15],
    [0, 0.01, 0.078, 0.132, 0.146],
    [0, 0.005, 0.104, 0.126, 0.138],
    [0, 0.001, 0.128, 0.116, 0.124],
    [0, -0.008, 0.151, 0.106, 0.112],
    [0, -0.02, 0.174, 0.093, 0.098],
    [0, -0.035, 0.196, 0.083, 0.087],
    [0, -0.051, 0.219, 0.073, 0.078],
    [0, -0.067, 0.244, 0.067, 0.074],
    [0, -0.081, 0.266, 0.065, 0.072],
    [0, -0.095, 0.29, 0.066, 0.069],
    [0, -0.107, 0.31, 0.064, 0.061],
    [0, -0.116, 0.331, 0.059, 0.052],
    [0, -0.122, 0.349, 0.044, 0.038],
    [0, -0.124, 0.36, 0.026, 0.024],
    [0, -0.125, 0.365, 0, 0],
  ];
  for (const r of path) r[3] *= k;
  return path;
}

function visage(h: Hide, profile: Ring[], coat: number, stag: boolean) {
  h.tube(
    profile,
    (i, c, s, p) => {
      const z = p.z,
        y = p.y;
      const eye = Math.hypot((z - 0.129) / 0.054, (y - 0.023) / 0.041);
      const radial = smoothstep(Math.abs(c), 0.47, 0.86);
      p.x += c * (0.006 * Math.exp(-1.65 * eye * eye) + 0.002 * Math.exp(-((eye - 1) ** 2) * 7)) * radial;
      const blaze = 0.027 + 0.01 * Math.cos(z * 32);
      let hex = mix(coat, stag ? 0x673328 : 0xaa4d28, smoothstep(s, 0.38, 0.86));
      hex = mix(
        hex,
        stag ? 0xc07d50 : 0xf0ad6c,
        smoothstep(-s, 0, 0.68) + 0.45 * smoothstep(z, 0.155, 0.226),
      );
      hex = mix(hex, 0x673326, smoothstep(1.92 - eye, 0.25, 1.35) * 0.94);
      const brow = 0.075 - 0.21 * (z - 0.092) - 0.76 * (z - 0.103) ** 2;
      hex = mix(
        hex,
        0xf9cf99,
        (1 - smoothstep(Math.abs(brow - y), 0.007, 0.032)) *
          (1 - smoothstep(Math.abs(z - 0.113), 0.035, 0.088)),
      );
      hex = mix(
        hex,
        0xfad39e,
        (1 - smoothstep(Math.abs(c), 0.051, 0.32)) *
          smoothstep(s, 0.56, 0.98) *
          (1 - smoothstep(Math.abs(z - 0.113), blaze, 0.115)) *
          0.53,
      );
      hex = mix(hex, cream, Math.max(smoothstep(-s, 0.55, 0.83), smoothstep(z - 0.068 * s, 0.24, 0.33)));
      hex = mix(stag ? 0x764432 : 0xa85f3f, hex, smoothstep(z, -0.049, 0.047));
      const jaw = smoothstep(-y, 0.119, 0.155) * smoothstep(z, 0.09, 0.256);
      return { hex, bone: [bone.skull, jaw > 0 ? bone.jaw : bone.lid, jaw], u: z, v: y, amount: c };
    },
    36,
    Z,
    X,
    hide.face,
  );
}

function muzzle(h: Hide) {
  h.tube(
    [
      [0, -0.097, 0.304, 0, 0],
      [0, -0.097, 0.317, 0.042, 0.025],
      [0, -0.101, 0.33, 0.055, 0.032],
      [0, -0.105, 0.349, 0.06, 0.036],
      [0, -0.106, 0.36, 0.0555, 0.033],
      [0, -0.108, 0.37, 0.046, 0.028],
      [0, -0.109, 0.376, 0.03, 0.022],
      [0, -0.111, 0.379, 0, 0],
    ],
    (i, c, s, p) => ({
      hex: mix(0x21151a, 0x4f3430, smoothstep(s, -0.17, 0.88)),
      u: p.x,
      v: p.y,
      amount: 0.76,
    }),
    22,
    Z,
    X,
    hide.muzzle,
  );
  h.tube(
    [
      [0, -0.132, 0.363, 0, 0],
      [0, -0.138, 0.362, 0.0026, 0.0034],
      [0, -0.144, 0.365, 0.0025, 0.0029],
      [0, -0.149, 0.362, 0, 0],
    ],
    0x402124,
    6,
    undefined,
    X,
    hide.liner,
  );
  for (const side of [-1, 1]) {
    h.tube(
      [
        [side * 0.064, -0.132, 0.275, 0, 0],
        [side * 0.061, -0.134, 0.29, 0.002, 0.002],
        [side * 0.056, -0.14, 0.315, 0.0023, 0.0027],
        [side * 0.047, -0.144, 0.337, 0.0024, 0.0026],
        [side * 0.032, -0.146, 0.354, 0.0023, 0.0023],
        [side * 0.015, -0.146, 0.361, 0.0022, 0.0022],
        [0, -0.143, 0.365, 0.0027, 0.0026],
      ],
      { hex: 0x492220, bone: [bone.skull, bone.jaw, 0.58] },
      5,
      undefined,
      Y,
      hide.liner,
    );
  }
}

// An ear is a folded leaf. Its light guard hairs turn into the ear canal,
// with a continuous dark edge and a russet reverse.
function ear(h: Hide, side: number, coat: number) {
  h.bone = side < 0 ? bone.leftEar : bone.rightEar;
  const width = [0.002, 0.027, 0.053, 0.068, 0.074, 0.068, 0.057, 0.043, 0.023, 0.00027];
  for (const inside of [true, false]) {
    h.patch(
      14,
      9,
      hide.ear,
      (u, t, p) => {
        const k = u * 2 - 1,
          m = Math.abs(k);
        const r = width[Math.round(t * 9)]!,
          d = k * r;
        const dx = 0.229 * t;
        const dy = 0.168 * t - 0.022 * Math.sin(Math.PI * t);
        const dz = -0.068 * t + 0.024 * Math.sin(Math.PI * t);
        const opening = 0.025 + 0.975 * Math.sqrt(Math.sin(Math.PI * t));
        const bend = inside
          ? (m ** 2 * 0.057 - 0.019) * opening
          : 0.038 * opening - 0.072 * opening * Math.sqrt(1 - k * k);
        p.set(side * (EAR.x + dx - d * 0.553), EAR.y + dy + d * 0.827, EAR.z + dz + bend);
        const rim = smoothstep(m, 0.75, 0.958);
        const fleece = 1 - smoothstep(m, 0.21, 0.8);
        let hex = inside
          ? mix(cream, mix(0x753b36, 0xd98564, smoothstep(t, 0.12, 0.58)), fleece)
          : mix(coat, 0x824233, smoothstep(t, 0.58, 0.93));
        hex = mix(hex, 0x341b21, Math.max(rim, smoothstep(t, 0.68, 0.97)));
        return {
          hex,
          u: (1 + t) * d,
          v: t * 0.305,
          bone: [bone.skull, h.bone as number, smoothstep(t, 0, 0.36)],
        };
      },
      inside === side > 0,
    );
  }
  h.bone = bone.skull;
}

type AntlerPoint = [number, number, number, number];
function antler(h: Hide, s: number) {
  function beam(path: AntlerPoint[], sides: number, main = false) {
    const rings = path.map(([x, y, z, r]): Ring => [
      s * (x + (s < 0 ? 0.017 : 0) * smoothstep(y, 0.313, 0.68)),
      y - (s > 0 ? 0.009 : 0) * smoothstep(y, 0.3, 0.67),
      z + 0.009 * s * Math.sin(y * 14),
      r,
      r * 0.89,
    ]);
    let distance = 0;
    h.tube(
      rings,
      (i, c, sin, p, turn) => {
        const r = rings[i]!;
        if (!turn && i) {
          const a = rings[i - 1]!;
          distance += Math.hypot(a[0] - r[0], a[1] - r[1], a[2] - r[2]);
        }
        const end = i / (rings.length - 1);
        const ridges = Math.sin(31.4 * turn + distance * 3.4);
        const base = main && i < 5;
        const relief = base ? 0.0033 : 0.00067;
        p.x += c * ridges * relief;
        p.z += sin * ridges * relief;
        let hex = mix(0x4b2924, 0xbc783e, 0.365 + 0.307 * sin + 0.36 * end + 0.129 * ridges);
        if (base) hex = mix(hex, i === 3 ? 0xba814e : 0x432825, 0.72);
        hex = mix(hex, 0xffe6ad, smoothstep(end, main ? 0.68 : 0.24, 0.955));
        return { hex, u: turn, v: distance, amount: 0.56 + end * 0.44 };
      },
      sides,
      undefined,
      X,
      hide.horn,
    );
  }
  beam(
    [
      [0.057, 0.086, 0.061, 0.035],
      [0.069, 0.135, 0.057, 0.037],
      [0.071, 0.15, 0.056, 0.044],
      [0.073, 0.162, 0.054, 0.045],
      [0.076, 0.171, 0.053, 0.032],
      [0.091, 0.199, 0.05, 0.032],
      [0.115, 0.235, 0.032, 0.033],
      [0.143, 0.264, 0.012, 0.031],
      [0.185, 0.312, -0.025, 0.028],
      [0.228, 0.356, -0.075, 0.027],
      [0.254, 0.389, -0.103, 0.027],
      [0.292, 0.44, -0.14, 0.024],
      [0.321, 0.49, -0.155, 0.022],
      [0.331, 0.533, -0.15, 0.02],
      [0.326, 0.578, -0.14, 0.017],
      [0.311, 0.627, -0.113, 0.012],
      [0.291, 0.673, -0.068, 0.008],
      [0.278, 0.712, -0.024, 0.0044],
      [0.277, 0.72, -0.013, 0],
    ],
    10,
    true,
  );
  beam(
    [
      [0.109, 0.231, 0.024, 0.024],
      [0.12, 0.252, 0.063, 0.023],
      [0.134, 0.28, 0.101, 0.019],
      [0.145, 0.324, 0.142, 0.014],
      [0.149, 0.383, 0.174, 0.008],
      [0.147, 0.415, 0.181, 0.004],
      [0.146, 0.422, 0.181, 0],
    ],
    8,
  );
  beam(
    [
      [0.237, 0.374, -0.089, 0.022],
      [0.237, 0.4, -0.065, 0.021],
      [0.232, 0.436, -0.031, 0.019],
      [0.218, 0.49, 0.012, 0.015],
      [0.212, 0.543, 0.037, 0.01],
      [0.216, 0.592, 0.047, 0.005],
      [0.219, 0.604, 0.048, 0],
    ],
    8,
  );
  beam(
    [
      [0.319, 0.499, -0.148, 0.019],
      [0.349, 0.526, -0.177, 0.017],
      [0.381, 0.57, -0.205, 0.014],
      [0.398, 0.619, -0.215, 0.01],
      [0.399, 0.663, -0.21, 0.005],
      [0.398, 0.676, -0.208, 0],
    ],
    8,
  );
}

export function deerHead(stag: boolean) {
  const h = new Hide(bone.skull);
  const coat = stag ? 0x8e4b32 : 0xb65e37;
  const profile = cranium(stag);
  visage(h, profile, coat, stag);
  muzzle(h);
  for (const side of [-1, 1]) {
    ear(h, side, coat);
    if (stag) antler(h, side);
  }
  return h.finish();
}
