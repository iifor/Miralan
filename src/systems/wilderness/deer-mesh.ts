import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hide } from '@/engine/render/wildlife-paint';
import { Hide, mix, smoothstep, type Ring, Z, X, down, type Binding } from './animal-hide';
import {
  WITHERS,
  POLL,
  sections,
  cervical,
  joints as bone,
  HIP_X,
  HIP_Y,
  HIP_Z,
  UPPER,
  CANNON,
  jointOf,
  SOLE,
  PASTERN,
} from './deer-bind';
import { deerHead } from './deer-head';

export { WITHERS, POLL };
const cream = 0xf2d7b3;
function torso(stag: boolean) {
  const h = new Hide(bone.trunk);
  const r = stag ? 1 : 0.97;
  const ribs: Ring[] = [
    [0, 1.035, -0.691, 0, 0],
    [0, 1.029, -0.682, 0.061, 0.093],
    [0, 1.029, -0.656, 0.109, 0.155],
    [0, 1.023, -0.613, 0.157, 0.201],
    [0, 1.021, -0.566, 0.188, 0.238],
    [0, 1.022, -0.506, 0.212, 0.262],
    [0, 1.022, -0.44, 0.228, 0.277],
    [0, 1.021, -0.387, 0.234, 0.271],
    [0, 1.018, -0.324, 0.232, 0.257],
    [0, 1.014, -0.262, 0.22, 0.244],
    [0, 1.01, -0.185, 0.211, 0.239],
    [0, 1.005, -0.106, 0.211, 0.238],
    [0, 0.997, -0.022, 0.222, 0.251],
    [0, 0.993, 0.052, 0.231, 0.273],
    [0, 0.987, 0.133, 0.235, 0.281],
  ];
  for (const ring of ribs) {
    ring[3] *= r;
    ring[4] *= r;
  }
  const shoulder = ribs.length;
  for (const [i, { width, tall }] of sections.entries()) {
    const [y, z, v, w] = tall;
    ribs.push([
      0,
      (y + v) / 2,
      (z + w) / 2,
      width * (r + (stag ? 0.085 : 0) * smoothstep(i, 2, 8)),
      (y - v) / 2,
    ]);
  }
  const end = ribs.length;
  const k = stag ? 1.091 : 1;
  ribs.push(
    [0, 1.452, 0.601, 0.109 * k, 0.067],
    [0, 1.495, 0.635, 0.098 * k, 0.06],
    [0, 1.54, 0.671, 0.092 * k, 0.057 * k],
    [0, 1.588, 0.713, 0.089 * k, 0.053 * k],
    [0, 1.627, 0.752, 0.083, 0.046],
    [0, 1.663, 0.787, 0.063, 0.034],
    [0, 1.701, 0.812, 0, 0],
  );
  const chestnut = stag ? 0x844734 : 0xad552f;
  const skin = h.tube(
    ribs,
    (i, c, s, p) => {
      const j = i - shoulder;
      const link = j < 0 ? bone.trunk : i < end ? cervical + j : bone.neck;
      if (i >= shoulder && i < end) {
        const a = sections[j]!.tall;
        p.z += 0.5 * s * (a[1] - a[3]);
      } else if (i >= end) p.z -= ribs[i]![4] * 1.78 * s;
      if (stag && j >= 3 && i <= end + 2) {
        const lock = 0.018 * smoothstep(-s, 0.4, 0.93) * Math.sin((i + 2 * c) * 1.28 + 12.4 * c);
        p.y += lock * 0.54;
        p.z -= lock;
      }
      const { x, y, z } = p;
      let hex = mix(chestnut, stag ? 0xbe8057 : 0xde814b, smoothstep(-s, -0.02, 0.63));
      hex = mix(hex, stag ? 0x572f26 : 0x82402a, smoothstep(s, 0.14, 0.81));
      hex = mix(hex, 0x472321, smoothstep(s, 0.92, 0.99) * (1 - smoothstep(i, shoulder + 1, shoulder + 5)));
      hex = mix(hex, cream, smoothstep(-s, 0.5 + 0.14 * Math.sin(z * 8), 0.86));
      // Light rump bounded by a dark horseshoe. The ventral line carries
      // through to the inner thigh rather than stopping at the haunch.
      const rump =
        z + 0.138 * (Math.max(0, s) + 0.08) ** 2 + 0.04 * Math.abs(x) - 0.16 * smoothstep(-s, 0.28, 0.79);
      hex = mix(hex, 0x3b1d1c, 1 - smoothstep(rump, -0.485, -0.416));
      hex = mix(hex, cream, 1 - smoothstep(rump, -0.551, -0.497));
      const mantle = smoothstep(j, -0.6, 5.9);
      const collar = stag ? 0x623d32 : 0xa25838;
      let neck = mix(collar, stag ? 0x4f2923 : 0x6c3226, smoothstep(s, 0.21, 0.94));
      neck = mix(neck, stag ? 0xb9724a : 0xdc9159, smoothstep(-s, 0.17, 0.82));
      neck = mix(
        neck,
        cream,
        smoothstep(-s - 0.12 * c * Math.sin(i * 1.3), 0.41, 0.92) * smoothstep(j, 2, 10),
      );
      neck = mix(neck, stag ? 0x754737 : 0xa26045, 0.64 * smoothstep(i, end + 0.3, end + 3.7));
      hex = mix(hex, neck, mantle);
      const amount = (stag ? 0.71 : 0.91) * (1 - smoothstep(j, -1, 3)) * smoothstep(z, -0.596, -0.498);
      const pair = z < 0 ? 2 : 0;
      const weight =
        0.217 *
        smoothstep(Math.abs(x), 0, 0.058) *
        smoothstep(1 - y, 0.085, 0.28) *
        (1 - smoothstep(Math.abs(z - HIP_Z[pair ? 1 : 0]), 0.08, 0.237));
      const anchor: Binding = weight ? [link, jointOf(pair + (x > 0 ? 1 : 0)), weight] : link;
      return {
        hex,
        u: (z + 0.671) / 1.251 + 0.038 * mantle * j,
        v: (y - 0.74) / 0.6 - 0.033 * mantle * j,
        amount,
        bone: anchor,
      };
    },
    28,
    Z,
    X,
    hide.flank,
  );
  h.tube(
    [
      [0, 1.19, -0.555, 0, 0],
      [0, 1.186, -0.585, 0.051, 0.042],
      [0, 1.165, -0.626, 0.076, 0.064],
      [0, 1.135, -0.672, 0.081, 0.061],
      [0, 1.09, -0.708, 0.073, 0.054],
      [0, 1.037, -0.731, 0.055, 0.043],
      [0, 1.001, -0.742, 0.031, 0.026],
      [0, 0.962, -0.753, 0, 0],
    ],
    (i, c, s) => ({
      hex: mix(cream, 0x482120, smoothstep(-s, -0.2, 0.52) * (1 - smoothstep(i, 3, 6))),
      bone: [bone.trunk, bone.tail, smoothstep(i, 0, 3)],
    }),
    14,
  );
  for (let i = 0; i < 4; i++) {
    const left = i % 2 === 0;
    const socket = h.socket(skin, i < 2 ? 14 : 4, i < 2 ? 18 : 10, left ? 15 : 22, left ? 20 : 27);
    leg(h, i, stag, socket);
  }
  return h.finish();
}

function leg(h: Hide, i: number, stag: boolean, socket: number[]) {
  const hind = i >= 2,
    side = i % 2 ? 1 : -1;
  const k = hind ? 1 : 0;
  const x = side * HIP_X[k],
    y = HIP_Y[k],
    z = HIP_Z[k],
    a = UPPER[k],
    b = CANNON[k];
  const root = jointOf(i);
  const thigh: Ring[] = hind
    ? [
        [x, -0.115, -0.017, 0.103, 0.147],
        [x, -0.152, 0.003, 0.094, 0.127],
        [x, -0.19, 0.022, 0.083, 0.103],
        [x, -0.24, 0.028, 0.067, 0.078],
        [x, -0.295, 0.024, 0.049, 0.054],
        [x, -0.388, 0.003, 0.038, 0.049],
      ]
    : [
        [x, -0.144, -0.044, 0.096, 0.122],
        [x, -0.17, -0.061, 0.086, 0.109],
        [x, -0.241, -0.059, 0.064, 0.08],
        [x, -0.302, -0.04, 0.05, 0.062],
        [x, -0.344, -0.029, 0.039, 0.047],
        [x, -0.397, -0.015, 0.034, 0.04],
      ];
  const rings: Ring[] = [
    ...thigh,
    [x, -a + 0.028, -0.005, 0.039, 0.044],
    [x, -a, -0.006, 0.04, 0.048],
    [x, -a - 0.035, -0.003, 0.036, 0.042],
    [x, -a - 0.073, 0, 0.028, 0.034],
    [x, -a - 0.171, 0.002, 0.023, 0.031],
    [x, -a - 0.25, 0.001, 0.022, 0.028],
    [x, -a - 0.306, -0.002, 0.026, 0.032],
    [x, -a - b + 0.019, -0.006, 0.03, 0.037],
    [x, -a - b - 0.012, -0.002, 0.032, 0.035],
    [x, -a - b - 0.035, 0.002, 0, 0],
  ];
  for (const ring of rings) {
    ring[1] += y;
    ring[2] += z;
  }
  const rows = h.tube(
    rings,
    (row, c, s, p) => {
      const dorsal = c * side;
      const upper = 1 - smoothstep(row, 0, 3);
      if (row === 4) {
        p.y -= (hind ? 0.042 : 0.069) * Math.max(0, -dorsal);
      }
      if (row < 4) {
        const inside = hind ? [0.706, 0.675, 0.642, 0.604] : [0.65, 0.612, 0.58, 0.543];
        const outside = hind ? [0.899, 0.822, 0.749, 0.68] : [0.894, 0.801, 0.73, 0.656];
        const r = dorsal < 0 ? inside[row]! : outside[row]!;
        p.y += (r - p.y) * Math.abs(dorsal);
      }
      const d = y - p.y;
      const coat = stag ? 0x914b33 : 0xad5635;
      let hex = mix(coat, 0x622e22, smoothstep(d, 0.24, 0.51));
      hex = mix(hex, 0xca824d, smoothstep(d, 0.45, 0.61));
      hex = mix(hex, 0xfac88b, smoothstep(-s, 0.1, 0.87) * 0.782);
      hex = mix(hex, cream, smoothstep(-side * c, 0.43, 0.92) * (1 - smoothstep(d, 0.23, 0.41)));
      hex = mix(hex, 0x613324, smoothstep(d, 0.62, 0.84));
      const hue = stag ? 0x8c482d : 0xb75e32;
      hex = mix(hex, hue, upper * smoothstep(dorsal, -0.7, 0.3));
      const influence = 0.364 + 0.624 * smoothstep(row, -0.41, 4.21);
      const link: Binding =
        row < 5 ? [bone.trunk, root, influence] : [root, root + 1, smoothstep(d, a - 0.064, a + 0.058)];
      return { hex, u: (p.z + 0.671) / 1.251 + 0.051 * d, v: (p.y - 0.74) / 0.6, amount: 0, bone: link };
    },
    16,
    down,
    X,
    hide.flank,
  );
  h.join(socket, rows[0]!);
}

// The ankle is shared by the four legs. A cloven sole contacts the local
// ground plane, independent of the cannon bone's flex angle.
function foot() {
  const h = new Hide();
  const top = PASTERN - SOLE;
  h.tube(
    [
      [0, top + 0.044, -0.005, 0, 0],
      [0, top + 0.021, -0.005, 0.031, 0.033],
      [0, top, -0.008, 0.033, 0.041],
      [0, top - 0.021, -0.005, 0.035, 0.038],
      [0, top - 0.043, 0.001, 0.031, 0.033],
      [0, top - 0.063, 0.008, 0.035, 0.042],
      [0, top - 0.089, 0.018, 0, 0],
    ],
    (i, c, s) => mix(0x773e29, 0xe69c64, smoothstep(-s, 0.01, 0.9) * 0.67),
    10,
    down,
  );
  for (const side of [-1, 1]) {
    h.tube(
      [
        [side * 0.012, -0.39, 0.007, 0, 0],
        [side * 0.016, -0.398, 0.008, 0.02, 0.033],
        [side * 0.019, -0.41, 0.012, 0.024, 0.041],
        [side * 0.022, -0.439, 0.022, 0.025, 0.054],
        [side * 0.024, -0.466, 0.031, 0.024, 0.063],
        [side * 0.024, -SOLE, 0.031, 0.022, 0.062],
        [side * 0.024, -SOLE, 0.03, 0, 0],
      ],
      (i, c, s, p) => ({ hex: mix(0x221820, 0x6f4937, 1 - smoothstep(i, 0.7, 3.9)), amount: 0.48 }),
      8,
      down,
      X,
      hide.leather,
    );
  }
  return h.finish();
}

export function deerGeometry(stag: boolean) {
  return { body: torso(stag), head: deerHead(stag), lower: foot() };
}

export function deerSkin(stag: boolean) {
  const { body, head, lower } = deerGeometry(stag);
  const at = POLL.clone().add(WITHERS);
  head.translate(at.x, at.y, at.z);
  const skin = mergeGeometries([body, head]);
  for (const part of [body, head]) part.dispose();
  return { skin, lower };
}
