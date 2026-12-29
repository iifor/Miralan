import {
  V,
  axisX,
  axisY,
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
  min,
  max,
} from '../miralan-herd/carve.mjs';
import { Fauna, pulse, arc } from './rig.mjs';
import { band, swingBand } from './band.mjs';
import { Clay } from './sculpt.mjs';
import { makeLegs, animatePaws } from './paws.mjs';
import { ear, milk, charcoal, rose, nose, skullField, snout, whiskers } from './fur.mjs';

const guides = {
  dog: {
    body: [0.749, -0.052],
    neck: [0.899, 0.435],
    head: [1.21, 0.716],
    fore: [0.168, [0.807, 0.458], [0.547, 0.31], [0.262, 0.469], [0.122, 0.44], [0.067, 0.488]],
    hind: [0.174, [0.874, -0.492], [0.609, -0.334], [0.324, -0.644], [0.133, -0.588], [0.067, -0.531]],
    shape: [0.145, 0.079, 0.044, 0.042, 0.078],
    stride: [1.23, 2.547],
    coat: [0xb96129, 0xf6b055, 0x803725, 0x302028],
    tail: [
      [0.93, -0.652, 0.073],
      [1.049, -0.845, 0.102],
      [1.214, -0.853, 0.123],
      [1.285, -0.668, 0.124],
      [1.201, -0.476, 0.108],
      [1.038, -0.522, 0.078],
      [1.073, -0.657, 0.014],
    ],
  },
  rabbit: {
    body: [0.468, -0.049],
    neck: [0.54, 0.417],
    head: [0.772, 0.599],
    fore: [0.133, [0.552, 0.431], [0.314, 0.297], [0.175, 0.448], [0.091, 0.475], [0.052, 0.529]],
    hind: [0.217, [0.56, -0.367], [0.31, -0.177], [0.171, -0.523], [0.068, -0.423], [0.056, -0.294]],
    shape: [0.119, 0.082, 0.047, 0.044, 0.075],
    stride: [1.048, 2.613],
    coat: [0xba8050, 0xe2ae73, 0x795035, 0x39252a],
    tail: [
      [0.542, -0.63, 0.069],
      [0.609, -0.742, 0.091],
      [0.672, -0.796, 0.075],
      [0.731, -0.827, 0.011],
    ],
  },
  fieldMouse: {
    body: [0.344, -0.081],
    neck: [0.387, 0.268],
    head: [0.43, 0.536],
    fore: [0.161, [0.381, 0.324], [0.214, 0.236], [0.122, 0.351], [0.078, 0.377], [0.03, 0.419]],
    hind: [0.211, [0.409, -0.406], [0.226, -0.215], [0.133, -0.546], [0.067, -0.491], [0.031, -0.388]],
    shape: [0.119, 0.061, 0.039, 0.029, 0.043],
    stride: [0.523, 1.668],
    coat: [0x9f6037, 0xd8935b, 0x583023, 0x37212a],
    tail: [
      [0.362, -0.645, 0.039],
      [0.187, -0.879, 0.034],
      [0.079, -1.114, 0.029],
      [0.062, -1.354, 0.024],
      [0.065, -1.606, 0.019],
      [0.101, -1.827, 0.012],
      [0.165, -1.983, 0.004],
    ],
  },
  panda: {
    body: [0.779, -0.126],
    neck: [0.935, 0.514],
    head: [0.921, 0.916],
    fore: [0.266, [0.911, 0.468], [0.635, 0.342], [0.301, 0.484], [0.148, 0.452], [0.112, 0.511]],
    hind: [0.287, [0.911, -0.706], [0.643, -0.581], [0.337, -0.837], [0.153, -0.817], [0.106, -0.749]],
    shape: [0.227, 0.174, 0.123, 0.122, 0.142],
    stride: [1.02, 1.834],
    coat: [0xf7edd4, 0xfff3d6, 0xc9ac82, 0x262431],
    tail: [
      [0.709, -1.064, 0.073],
      [0.651, -1.151, 0.072],
      [0.576, -1.163, 0.027],
    ],
  },
  boar: {
    body: [0.764, -0.153],
    neck: [0.903, 0.481],
    head: [0.804, 0.914],
    fore: [0.221, [0.92, 0.411], [0.624, 0.286], [0.324, 0.448], [0.139, 0.416], [0.075, 0.451]],
    hind: [0.224, [0.938, -0.684], [0.662, -0.507], [0.344, -0.854], [0.153, -0.804], [0.075, -0.751]],
    shape: [0.193, 0.119, 0.066, 0.062, 0.081],
    stride: [1.123, 2.416],
    coat: [0x75442d, 0xbe8752, 0x412535, 0x34232c],
    tail: [
      [0.979, -0.977, 0.035],
      [0.893, -1.11, 0.028],
      [0.717, -1.159, 0.023],
      [0.581, -1.182, 0.046],
      [0.493, -1.217, 0.028],
      [0.441, -1.257, 0.005],
    ],
  },
  cat: {
    body: [0.62, -0.04],
    neck: [0.876, 0.106],
    head: [1.159, 0.241],
    fore: [0.123, [0.71, 0.183], [0.472, 0.119], [0.248, 0.166], [0.133, 0.172], [0.073, 0.209]],
    hind: [0.208, [0.447, -0.311], [0.316, -0.021], [0.116, -0.258], [0.083, -0.173], [0.061, -0.026]],
    shape: [0.129, 0.082, 0.064, 0.061, 0.087],
    stride: [0.87, 1.69],
    coat: [0xde7734, 0xffbb64, 0x994323, 0x45252e],
    tail: [
      [0.211, -0.481, 0.078, 0],
      [0.135, -0.619, 0.104, 0.279],
      [0.111, -0.46, 0.102, 0.496],
      [0.108, -0.089, 0.096, 0.527],
      [0.109, 0.231, 0.093, 0.413],
      [0.124, 0.481, 0.081, 0.15],
      [0.177, 0.473, 0.047, -0.092],
      [0.226, 0.396, 0.009, -0.161],
    ],
  },
};
export const mammals = Object.keys(guides);

function trunk(m, b) {
  const { hare, cat, dog, panda, mouse, boar, skull } = b;
  const trunk = (y, z, rx, ry, rz, pitch = 0, blend = 0.073) =>
    m.part([0, y, z], [rx, ry, rz], 'Body', blend, pitch);
  if (hare) {
    trunk(0.473, -0.009, 0.265, 0.254, 0.563, 0.049);
    trunk(0.517, -0.381, 0.318, 0.323, 0.362);
    trunk(0.466, 0.343, 0.22, 0.24, 0.287);
  } else if (cat) {
    trunk(0.371, -0.172, 0.296, 0.37, 0.377);
    trunk(0.633, 0.002, 0.272, 0.464, 0.254, -0.291);
    trunk(0.787, 0.094, 0.212, 0.296, 0.24, -0.138);
  } else if (dog) {
    trunk(0.759, 0.011, 0.255, 0.291, 0.632, -0.041);
    trunk(0.769, -0.437, 0.242, 0.244, 0.314);
    trunk(0.733, 0.328, 0.262, 0.321, 0.281);
    trunk(0.9, 0.276, 0.218, 0.192, 0.281);
  } else if (mouse) {
    trunk(0.342, -0.101, 0.303, 0.253, 0.613, 0.013);
    trunk(0.392, -0.411, 0.306, 0.294, 0.358);
    trunk(0.338, 0.212, 0.247, 0.233, 0.299);
  } else if (panda) {
    trunk(0.775, -0.208, 0.509, 0.477, 0.868, 0.029);
    trunk(0.808, -0.596, 0.471, 0.521, 0.544);
    trunk(0.861, 0.337, 0.442, 0.52, 0.498);
    trunk(0.902, 0.563, 0.311, 0.378, 0.393);
  } else if (boar) {
    trunk(0.76, -0.151, 0.373, 0.39, 0.757, -0.037);
    trunk(0.767, -0.611, 0.339, 0.378, 0.403);
    trunk(0.838, 0.267, 0.358, 0.446, 0.416);
    trunk(1.084, 0.271, 0.253, 0.246, 0.474);
    trunk(0.921, 0.544, 0.286, 0.314, 0.39, 0.271);
  }
  const neck = b.pose.get('Neck');
  const w = panda ? 0.317 : boar ? 0.238 : mouse ? 0.174 : hare ? 0.161 : cat ? 0.176 : 0.196;
  m.along(neck, skull, w, w * 0.65, 'Neck', 0.081);
  if (dog) m.part([0, 0.947, 0.494], [0.231, 0.247, 0.239], 'Neck', 0.132, -0.419);
  if (cat) m.part([0, 0.873, 0.16], [0.239, 0.367, 0.242], 'Neck', 0.083, -0.123);
}

function bodyTone(b, p) {
  const { x, y, z } = p,
    { base, amber, umber, ink, hare, mouse, panda, dog, cat } = b;
  const flank = abs(x),
    arc = 0.01 * sin(27 * z + 17 * y) + 0.009 * sin(38 * x - 34 * z);
  let coat = dye(base, amber, 0.33 + 0.19 * cos(8 * y + z * 2));
  const legs = smooth(0.492, 0.239, y);
  if (panda) {
    const saddle = max(smooth(-0.06, 0.089, z - y * 0.061 + arc), smooth(0.493, 0.299, y));
    const legs = max(saddle, smooth(0.873, 0.51, y) * smooth(0.365, 0.637, -z + arc));
    const pale = wash(base, 0.933 + 0.058 * sin(y * 6));
    const black = wash(ink, 0.938 + 0.232 * sin(4 * x - 7 * z) + 0.21 * y);
    return dye(pale, black, legs);
  }
  if (dog) {
    coat = dye(coat, umber, 0.328 * smooth(0.71, 1.06, y));
    const blaze =
      smooth(0.053, -0.013, y - 0.532 - 0.994 * max(0, z - 0.467) + arc) * smooth(0.182, 0.369, z);
    const belly = max(0.718 * smooth(0.552, 0.421, y), blaze, legs);
    coat = dye(coat, milk, max(belly, legs));
    coat = dye(
      coat,
      milk,
      0.697 * smooth(0.726, 0.349, z) * smooth(0.236, 0.008, flank) * smooth(0.71, 0.476, y),
    );
  } else if (cat) {
    const tabby = sin(27 * z + 7 * sin(7 * y) + 1.363 * cos(18 * x));
    coat = dye(coat, umber, 0.77 * smooth(0.356, 1, tabby) * smooth(0.199, 0.331, flank));
    const stripe = sin(y * 53 + 4 * cos(14 * x));
    coat = dye(coat, umber, 0.539 * smooth(0.21, 0.887, stripe) * smooth(0.782, 0.506, y));
    const bib = smooth(0.175, 0.043, flank) * smooth(0.099, 0.243, z);
    coat = dye(coat, milk, max(bib, smooth(0.231, 0.149, y + arc)));
  } else if (hare || mouse) {
    const height = mouse ? 0.357 : 0.524;
    const winter = smooth(height - 0.025, height - 0.142, y + 0.036 * cos(7 * z) + arc);
    coat = dye(coat, umber, 0.578 * smooth(height - 0.03, height + 0.269, y));
    coat = dye(coat, milk, winter * 0.91 * (1 - 0.83 * smooth(0.176, 0.289, flank)));
    coat = dye(coat, mouse ? rose : milk, smooth(mouse ? 0.156 : 0.218, mouse ? 0.094 : 0.113, y));
  } else {
    coat = dye(coat, ink, 0.878 * smooth(0.862, 1.235, y + arc));
    coat = dye(coat, ink, 0.64 * legs);
    const streak = sin(37 * y + 3.1 * z + 0.624 * cos(14 * z));
    coat = dye(coat, amber, 0.387 * smooth(0.504, 0.991, streak) * smooth(1.135, 0.699, y));
  }
  return wash(coat, 1 - 0.243 * smooth(0.134, 0.017, flank) * smooth(0.749, 0.284, y));
}
function brush(b, guide) {
  const { hare, dog, cat, mouse, panda, base, ink, umber } = b;
  const rows = guide.map(([y, z, w, x = 0], i) => {
    b.joint('Tail' + i, [x, y, z], i ? 'Tail' + (i - 1) : 'Body');
    return [x, y, z, w];
  });
  const bind = (p, u) => {
    const a = u * (rows.length - 1),
      index = min(rows.length - 2, Math.floor(a));
    return weights('Tail' + index, 'Tail' + (index + 1), a - index);
  };
  sweep(
    b.g,
    rows,
    bind,
    (u, a) => {
      if (mouse) return dye(umber, rose, 0.616 + 0.147 * sin(a) + 0.111 * cos(u * 79));
      if (panda || hare) return dye(base, milk, 0.52 + 0.475 * sin(a));
      if (cat) return dye(dye(base, umber, smooth(0.072, 0.793, sin(39 * u))), milk, smooth(0.69, 0.871, u));
      if (dog) {
        const pale = smooth(0.102, 0.826, sin(a));
        return dye(base, milk, max(pale, smooth(0.502, 0.901, u)));
      }
      return dye(umber, ink, smooth(0.44, 0.688, u));
    },
    {
      axis: axisX,
      steps: rows.length * 4,
      n: mouse ? 9 : 14,
      slot: mouse ? 3 : 13,
      hair: 0.229,
      shine: 0.18,
    },
  );
}

function muzzle(m, b) {
  const { boar, dog, hare, panda, cat, mouse, skull, base, amber, ink, umber } = b;
  const guide = panda
    ? [
        [-0.288, 0.041, 0.057, -0.082],
        [-0.209, 0.242, 0.211, -0.226],
        [-0.095, 0.329, 0.308, -0.296],
        [0.028, 0.359, 0.338, -0.307],
        [0.133, 0.33, 0.295, -0.277],
        [0.225, 0.249, 0.214, -0.229],
        [0.282, 0.168, 0.078, -0.177],
        [0.341, 0.136, 0.018, -0.145],
        [0.379, 0.053, -0.045, -0.107],
        [0.39, 0.018, -0.065, -0.086],
      ]
    : boar
      ? [
          [-0.264, 0.034, 0.051, -0.063],
          [-0.203, 0.191, 0.211, -0.18],
          [-0.074, 0.241, 0.256, -0.243],
          [0.04, 0.226, 0.228, -0.224],
          [0.151, 0.19, 0.138, -0.211],
          [0.261, 0.144, 0.103, -0.191],
          [0.389, 0.108, 0.071, -0.142],
          [0.492, 0.109, 0.072, -0.126],
          [0.55, 0.077, 0.037, -0.079],
        ]
      : dog
        ? [
            [-0.194, 0.036, 0.067, -0.072],
            [-0.123, 0.176, 0.163, -0.184],
            [-0.031, 0.213, 0.214, -0.211],
            [0.044, 0.226, 0.213, -0.2],
            [0.123, 0.193, 0.153, -0.183],
            [0.182, 0.136, 0.059, -0.151],
            [0.227, 0.114, 0.023, -0.124],
            [0.312, 0.096, 0.015, -0.092],
            [0.357, 0.074, -0.002, -0.073],
            [0.378, 0.018, -0.019, -0.034],
          ]
        : hare
          ? [
              [-0.197, 0.056, 0.062, -0.085],
              [-0.167, 0.155, 0.156, -0.161],
              [-0.086, 0.213, 0.213, -0.193],
              [0.034, 0.223, 0.199, -0.198],
              [0.143, 0.193, 0.118, -0.17],
              [0.21, 0.144, 0.073, -0.137],
              [0.259, 0.113, 0.009, -0.129],
              [0.296, 0.086, -0.034, -0.113],
              [0.327, 0.011, -0.059, -0.093],
            ]
          : cat
            ? [
                [-0.242, 0.048, 0.076, -0.073],
                [-0.166, 0.211, 0.184, -0.172],
                [-0.053, 0.283, 0.241, -0.24],
                [0.074, 0.281, 0.234, -0.226],
                [0.169, 0.227, 0.172, -0.188],
                [0.229, 0.163, 0.063, -0.144],
                [0.268, 0.113, 0.004, -0.107],
                [0.297, 0.035, -0.038, -0.079],
                [0.303, 0.009, -0.049, -0.065],
              ]
            : [
                [-0.207, 0.026, 0.066, -0.066],
                [-0.129, 0.174, 0.149, -0.157],
                [-0.021, 0.214, 0.193, -0.182],
                [0.066, 0.2, 0.172, -0.166],
                [0.18, 0.147, 0.086, -0.134],
                [0.25, 0.111, 0.033, -0.101],
                [0.332, 0.074, -0.014, -0.083],
                [0.394, 0.049, -0.031, -0.074],
                [0.415, 0.011, -0.039, -0.064],
              ];
  const eye = panda
    ? [0.248, 0.014, 0.051, 0.043, 0.884]
    : cat
      ? [0.218, 0.025, 0.075, 0.049, 1.073]
      : mouse
        ? [0.166, 0.023, 0.049, 0.046, 0.51]
        : dog
          ? [0.161, 0.022, 0.058, 0.031, 0.73]
          : boar
            ? [0.137, 0.012, 0.045, 0.031, 0.36]
            : [0.133, 0.019, 0.053, 0.044, 0.305];
  const pitch = boar ? 0.219 : mouse ? 0.109 : panda ? 0.159 : 0.014;
  return skullField(
    m,
    {
      center: skull,
      guide,
      eye,
      pitch,
      slot: cat ? 19 : mouse ? 22.25 : panda ? 22 : hare || boar ? 18.25 : 18,
      paint: (x, y, z, dx, dy) => {
        const u = abs(x),
          v = y + 0.012 * sin(29 * z) - 0.018 * cos(22 * x);
        const cheek = smooth(-0.028, -0.111, v);
        const bib = max(cheek, smooth(0.224, 0.279, z) * smooth(0.057, -0.038, y));
        const radius = hypot(dx, dy);
        let paint = dye(base, amber, 0.24 + 0.139 * cos(11 * z));
        if (panda) {
          const socket = hypot((dx + 0.281 - 0.376 * dy) * 0.592, (dy + 0.532) * 0.424);
          paint = dye(base, ink, smooth(1.739, 1.133, socket));
          paint = dye(paint, milk, 0.621 * smooth(0.224, 0.317, z));
        } else if (cat) {
          const brow = cos(abs(x) * 76 + 8 * y - 1.2 * cos(13 * z));
          const m = smooth(0.036, 0.007, abs(0.113 + abs(0.055 - u) * 0.835 - y));
          const mark = smooth(0.128, 0.105, u) * smooth(0.13, 0.198, z) * m;
          paint = dye(paint, umber, max(0.84 * smooth(0.071, 0.987, brow) * smooth(0.097, 0.179, y), mark));
          paint = dye(
            paint,
            umber,
            0.663 *
              smooth(0.024, 0.185, u) *
              smooth(0.177, 0.14, z) *
              smooth(0.466, 0.969, sin(y * 56 + 7 * z)),
          );
          paint = dye(paint, milk, max(bib, 0.773 * smooth(0.056, 0.011, u) * smooth(0.128, 0.227, z)));
          paint = dye(paint, milk, 0.9 * smooth(1.195, 0.316, hypot(dx * 0.709, dy + 1.179)));
        } else if (dog) {
          const line = smooth(0.065, 0.014, abs(x) + 0.011 * sin(z * 41)) * smooth(0.083, 0.174, z);
          paint = dye(paint, milk, max(line, bib));
          paint = dye(paint, milk, 0.873 * smooth(0.933, 0.191, hypot(dx * 0.766, dy - 1.366)));
          paint = dye(paint, umber, 0.565 * smooth(0.374, 0.161, z) * smooth(0.151, 0.202, u));
        } else if (boar) {
          paint = dye(paint, ink, 0.629 * smooth(0.024, 0.217, y));
          const arch = hypot(dx * 0.425, dy - 1.371);
          paint = dye(paint, amber, 0.857 * smooth(1.073, 0.264, arch));
          paint = dye(paint, amber, cheek * 0.62);
          paint = dye(paint, umber, smooth(0.381, 0.511, z));
        } else {
          paint = dye(paint, milk, bib);
          paint = dye(paint, umber, 0.347 * smooth(0.048, 0.172, y));
          if (hare) paint = dye(paint, milk, 0.915 * smooth(2.119, 1.082, radius));
          if (mouse) paint = dye(paint, umber, 0.434 * smooth(0.137, 0.048, u));
        }
        return paint;
      },
    },
    b.growth,
  );
}

function details(b, make) {
  const { hare, dog, panda, cat, mouse, boar, base, amber, umber, ink, g } = b;
  const ears = panda
    ? [0.18, 0.217, -0.066, 0.149, 0.191, -0.081, 0.153, 'round']
    : dog
      ? [0.11, 0.127, -0.062, 0.068, 0.219, -0.037, 0.094, 'point']
      : boar
        ? [0.124, 0.155, -0.104, 0.137, 0.211, -0.131, 0.125, 'pig']
        : cat
          ? [0.144, 0.118, -0.001, 0.098, 0.253, -0.019, 0.121, 'point']
          : mouse
            ? [0.102, 0.116, -0.036, 0.146, 0.194, -0.065, 0.131, 'round']
            : [0.087, 0.136, -0.031, 0.097, 0.568, -0.18, 0.097, 'hare'];
  const [x, y, z, ex, ey, ez, w, type] = ears;
  for (const side of sides) {
    const left = side < 0;
    ear(
      g,
      b,
      'Ear' + side,
      make(side * x, y, z),
      [side * ex, ey * (left ? 0.985 : 1), ez + (hare && left ? -0.089 : 0)],
      [(mouse ? 0.611 : 0.259) * side, 0.016, 1],
      w,
      panda ? ink : base,
      panda ? charcoal : boar ? rgb(0x934939) : mouse ? rgb(0xf79882) : rose,
      {
        type,
        tip: panda || boar ? ink : cat ? umber : hare ? charcoal : umber,
        rim: panda || boar ? umber : hare ? milk : amber,
        curve: boar ? 0.19 : hare ? -0.284 : 0.137,
        steps: hare ? 22 : 15,
        n: 22,
      },
    );
  }
  const snub = boar
    ? [0.144, 0.111, 0.063, -0.022, 0.539, 0xb96955]
    : dog
      ? [0.072, 0.041, 0.044, -0.024, 0.362]
      : panda
        ? [0.09, 0.056, 0.054, -0.052, 0.375]
        : hare
          ? [0.037, 0.021, 0.017, -0.048, 0.313, 0x99564e]
          : cat
            ? [0.04, 0.021, 0.023, -0.027, 0.291, 0xe17c62]
            : [0.033, 0.026, 0.031, -0.046, 0.402, 0xef8176];
  const [a, h, d, ny, nz, tint] = snub;
  snout(g, make, { w: a, h, d, y: ny, z: nz, paint: tint ? rgb(tint) : nose, split: boar || dog || panda });
  // A dark cleft forks towards the corners of the mouth. The whisker
  // pads are modelled separately, and carry a fan of fine vibrissae.
  const lip = (s, rows, col = charcoal) =>
    sweep(
      g,
      rows.map(([x, y, z, r]) => [...make(x * s, y, z).toArray(), r]),
      'Head',
      col,
      { steps: 9, n: 6, axis: axisY, slot: 5 },
    );
  if (!boar) {
    const [padW, padH, padZ, droop] = cat
      ? [0.058, 0.038, 0.258, -0.071]
      : hare
        ? [0.056, 0.041, 0.281, -0.083]
        : panda
          ? [0.063, 0.039, 0.335, -0.104]
          : dog
            ? [0.053, 0.035, 0.317, -0.062]
            : [0.036, 0.021, 0.364, -0.077];
    const w0 = (dog ? 0.826 : 0.766) * padW,
      length = padW * 1.116;
    for (const side of sides) {
      const pad = make(w0 * side, droop, padZ);
      bead(g, pad, padW, padH, length, 'Head', (u) => dye(wash(milk, 0.862), milk, u), { n: 14, steps: 8 });
      if (dog)
        lip(
          side,
          [
            [0, -0.047, 0.366, 0.006],
            [0, -0.076, 0.363, 0.005],
            [0.05, -0.089, 0.35, 0.0057],
            [0.089, -0.069, 0.31, 0.006],
            [0.106, -0.057, 0.252, 0.0026],
            [0.114, -0.055, 0.219, 0.00044],
          ],
          nose,
        );
      else if (panda)
        lip(
          side,
          [
            [0, -0.076, 0.388, 0.004],
            [0, -0.112, 0.376, 0.005],
            [0.045, -0.128, 0.369, 0.005],
            [0.083, -0.122, 0.35, 0.005],
            [0.128, -0.091, 0.319, 0.001],
          ],
          nose,
        );
      else
        lip(
          side,
          [
            [0, ny - 0.01, nz + d * 0.57, 0.002],
            [0, droop + 0.008, padZ + length * 0.729, 0.004],
            [0.24 * padW, droop - 0.51 * padH, padZ + length * 0.716, 0.004],
            [0.81 * padW, droop - 0.836 * padH, padZ + length * 0.556, 0.0036],
            [1.454 * padW, droop - 0.62 * padH, padZ + length * 0.308, 0.002],
            [1.56 * padW, droop, padZ, 0.001],
          ],
          nose,
        );
      if (cat || hare || dog) {
        for (const [dx, dy] of [
          [0.26, 0.035],
          [-0.149, -0.284],
          [0.518, -0.262],
        ]) {
          const at = make(
            (w0 + dx * padW) * side,
            droop + padH * dy,
            padZ + length * Math.sqrt(1 - dx ** 2 - dy ** 2),
          );
          bead(g, at, 0.0039, 0.0033, 0.0028, 'Head', umber, { n: 6, steps: 3, slot: 5 });
        }
      }
    }
    if (cat || hare || mouse)
      whiskers(
        g,
        make,
        [padW * 1.179, droop - 0.001, padZ + 0.013],
        cat ? 0.301 : mouse ? 0.246 : hare ? 0.203 : 0.111,
        cat || mouse ? 4 : 3,
      );
  } else {
    for (const s of sides) {
      lip(s, [
        [0.081, -0.092, 0.516, 0.004],
        [0.096, -0.071, 0.473, 0.007],
        [0.113, -0.063, 0.354, 0.008],
        [0.139, -0.055, 0.288, 0.006],
        [0.151, -0.044, 0.216, 0.002],
      ]);
      const curve = [
        [0.084, -0.118, 0.317, 0.039],
        [0.137, -0.109, 0.353, 0.041],
        [0.187, -0.058, 0.36, 0.031],
        [0.202, 0.012, 0.361, 0.021],
        [0.197, 0.069, 0.338, 0.009],
        [0.187, 0.093, 0.319, 0.0009],
      ];
      sweep(
        g,
        curve.map(([x, y, z, r]) => [...make(x * s, y, z).toArray(), r]),
        'Head',
        (u) => dye(rgb(0x865039), milk, smooth(0.012, 0.576, u)),
        { slot: 2, n: 10, steps: 14 },
      );
    }
    for (let j = 0; j < 25; j++) {
      const f = j / 24,
        z = mix(-0.739, 0.659, f);
      const r = Math.sqrt(max(0, 1 - ((z - 0.271) / 0.48) ** 2));
      const y = max(1.054 + 0.068 * cos((z + 0.314) * 5), 1.081 + 0.239 * r);
      const width = 0.084 + 0.033 * sin(f * 32);
      const ht = 0.114 + 0.023 * cos(f * 18) + 0.021 * sin(f * 70);
      const pts = [
        [0, y - 0.105, z, width * 1.42, 0.044],
        [-0.016, y - 0.031, z - 0.026, width, 0.074],
        [0.017, y + 0.026, z - 0.071, width * 0.741, 0.052],
        [0.017 * cos(j), y + ht * 0.693, z - 0.107, 0.013, 0.012],
      ];
      sweep(g, pts, 'Body', (t, a) => dye(ink, umber, 0.467 + 0.264 * cos(a) - 0.338 * t), {
        n: 8,
        steps: 5,
        slot: 13,
        hair: 0.1,
      });
    }
  }
}

function actions(b, guide) {
  const { cat, hare, mouse, dog, boar, panda } = b;
  const clips = [['Idle', mouse ? 2.827 : cat ? 5.354 : hare ? 3.804 : boar ? 4.25 : 4.847, 110]];
  if (!cat) {
    const time = mouse ? 0.362 : panda ? 0.823 : 0.497;
    b.extras.turnArc = hare ? 0.559 : mouse ? 0.756 : panda ? 0.99 : 0.738;
    clips.push(
      ['Walk', mouse ? 0.542 : hare ? 0.716 : panda ? 1.003 : 0.823, 84],
      ['Gallop', mouse ? 0.358 : hare ? 0.469 : 0.514, 86],
      ['Turn_Left', time, 64],
      ['Turn_Right', time, 64],
    );
  }
  for (const [name, time, n] of clips)
    b.add(name, time, n, (frame, u, beat) => {
      const { moving, fast, pitch, sway, bounce, slow } = animatePaws(b, frame, name, u, beat);
      const breath = sin(beat),
        idle = moving ? 0 : 1;
      const sniff =
        (boar ? 0.389 : mouse ? 0.257 : hare ? 0.229 : dog ? 0.141 : 0.103) *
        idle *
        arc(u, 0.098, 0.219, 0.346, 0.523);
      const look = idle * (0.227 * pulse(u, 0.694, 0.213) - 0.082 * pulse(u, 0.176, 0.176));
      const tilt = idle * 0.079 * pulse(u, 0.761, 0.129);
      const turn = name === 'Turn_Right' ? 1 : name === 'Turn_Left' ? -1 : 0;
      const watch = fast ? -0.078 : moving ? -0.035 : 0;
      const bob =
        idle * 0.013 * slow + (mouse || hare ? 0.018 : 0.006) * sin(beat * (moving ? 2 : 8)) * sniff * 4;
      frame.spin('Neck', watch + 0.527 * sniff - 0.477 * pitch + bob, look * 0.536, -0.036 * sway);
      frame.spin('Head', 0.511 * sniff - 0.239 * pitch + 0.011 * breath + bob, look + 0.179 * turn, tilt);
      for (const s of sides) {
        const listen = pulse(u, s > 0 ? 0.603 : 0.271, 0.063) * idle;
        const bend = (hare ? 0.264 : 0.136) * listen;
        frame.spin(
          'Ear' + s,
          moving
            ? (fast && hare ? -0.625 : -0.052) + 0.755 * pitch + 0.037 * sin(beat + s * 0.22)
            : -bend + 0.014 * slow,
          s * (bend * 1.866 + idle * 0.093 * breath),
          s * (0.053 * slow + 0.132 * listen),
        );
      }
      for (let i = 0; i < guide.length; i++) {
        const key = 'Tail' + i,
          v = i / (guide.length - 1);
        if (mouse) {
          const lift = -(bounce - (moving ? 0.01 : 0)) - 0.558 * pitch;
          frame.spin(
            key,
            i === 0
              ? -pitch + lift * 1.701 + 0.011 * slow + 0.027 * Number(fast)
              : i === 1
                ? -0.462 * lift
                : 0,
            0.117 * sin(beat * (moving ? 1 : 2) - v * 3.1),
            0,
          );
        } else if (cat) frame.spin(key, 0, 0.161 * sin(beat * 3 - v * 3) * smooth(0.49, 0.919, v), 0);
        else if (dog)
          frame.spin(
            key,
            (fast ? 0.099 : 0.018) * sin(beat - v * 3) * v,
            0.029 * slow,
            0.379 * sin(beat * (moving ? 1 : 4) - v * 3.5) * (i ? 0.087 : 1),
          );
        else if (boar)
          frame.spin(
            key,
            0.021 * sin(beat - v * 3) + (i || !fast ? 0 : 0.409),
            0,
            0.108 * cos(beat * (moving ? 1 : 3) - v * 2.1),
          );
        else frame.spin(key, -0.234 * pitch, 0, 0.066 * slow);
      }
      swingBand(b, frame, beat, moving, fast);
      if (!moving)
        frame.size('Lids', 1, 1 - 0.967 * max(pulse(u, 0.318, 0.035), 0.83 * pulse(u, 0.746, 0.026)), 1);
    });
}

export function makeMammal(id) {
  const d = guides[id],
    b = new Fauna(id, [0, ...d.body], { strideLength: d.stride });
  const [base, amber, umber, ink] = d.coat.map(rgb);
  Object.assign(b, {
    dog: id === 'dog',
    hare: id === 'rabbit',
    mouse: id === 'fieldMouse',
    cat: id === 'cat',
    panda: id === 'panda',
    boar: id === 'boar',
    base,
    amber,
    umber,
    ink,
    skull: new V(0, ...d.head),
    shape: d.shape,
    stride: d.stride,
    legs: [],
  });
  b.joint('Neck', [0, ...d.neck], 'Body');
  b.joint('Head', b.skull, 'Neck');
  const m = new Clay();
  trunk(m, b);
  b.growth = b.panda ? 1.212 : b.boar ? 1.097 : b.dog ? 1.135 : b.mouse ? 0.964 : b.hare ? 1.052 : 1;
  const { face, island, make } = muzzle(m, b);
  m.make(b.g, (p) => face(p, bodyTone(b, p)), {
    step: b.mouse || b.hare ? 0.014 : b.dog || b.cat ? 0.016 : 0.019,
    triangles: b.mouse ? 7920 : 11356,
    relax: 13,
    slot: b.hare || b.mouse || b.boar ? 24 : 16,
    island,
  });
  band(b, m.field);
  makeLegs(b, d.fore, d.hind, (p) => face(p, bodyTone(b, p)), m.field);
  brush(b, d.tail);
  details(b, make);
  actions(b, d.tail);
  return b;
}
