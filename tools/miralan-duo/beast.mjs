import { plumeCoats } from './spirit-plumes.mjs';
import { spiritFace, mantle, crest, spiritEar, petalPin, hockTufts, ruff } from './spirit.mjs';
import { sculptSpirit } from './faces.mjs';
import { Form, colors, blend, sides, cos, sin } from './forms.mjs';
import { saveModel } from './rig.mjs';
import { haunches, paws } from './sculpt.mjs';
import { animalRig } from './gait.mjs';
function sculpt(f) {
  const rig = animalRig(f),
    g = new Form(rig.names);
  const head = 'Head',
    chest = 'Chest';
  const dark = f ? 'mulberry' : 'deep',
    mid = f ? 'damson' : 'ocean',
    bright = f ? 'rose' : 'wave',
    glow = f ? 'flame' : 'foam',
    white = f ? 'dew' : 'ice',
    coat = f ? 'ink' : 'indigo';
  const tuft = (c, b, p, a = [1, 0, 0], n = 10) => g.sweep(c, b, p, a, n);
  haunches(g, f);
  g.part('Neck');
  tuft(
    coat,
    ({ y }) => blend(chest, 'Neck', (y - 1.2) / 0.42),
    [
      [0, 1.039, 0.48, 0.296],
      [0, 1.305, 0.583, 0.396],
      [0, 1.53, 0.693, 0.373],
      [0, 1.744, 0.9, 0.326],
    ],
    undefined,
    16,
  );
  g.part('Legs');
  for (const leg of rig.legs) {
    paws(g, rig, leg, coat, dark, bright, glow);
    hockTufts(g,rig,leg,f,bright,mid,glow);
  }
  ruff(g,f,{bright,mid,dark,coat,glow});
  const brows = new Map();
  g.part('Face');
  const skull = spiritFace(g, f, { coat, dark, mid, bright, glow }, brows);
  mantle(g, f, { coat, dark, mid, bright, glow, white });
  crest(g, f, { coat, dark, mid, bright, glow });
  g.part('Brow');
  // Seat the sockets tangent to the forehead, including the top facet.
  const crownStone = (y, z, r, c, rim, pitch) => {
    const i = g.p.length;
    g.gem(head, 0, y, z, r, c, rim);
    for (let j = i; j < g.p.length; j++) {
      const p = g.p[j],
        h = p.y - y,
        d = p.z - z;
      p.y = y + h * cos(pitch) + d * sin(pitch);
      p.z = z + d * cos(pitch) - h * sin(pitch);
      const n = g.normals[j],
        v = n.y;
      n.y = v * cos(pitch) + n.z * sin(pitch);
      n.z = n.z * cos(pitch) - v * sin(pitch);
    }
  };
  crownStone(1.979, 1.26, 0.106, glow, bright, 0.665);
  crownStone(1.835, 1.341, 0.041, white, mid, 0.462);
  for (const s of sides) {
    g.part('Ears');
    const ear = 'Ear' + (s === 1 ? 'L' : 'R');
    const flip = (path) => path.map(([x, ...a]) => [s * x, ...a]);
    spiritEar(g, f, s, ear, bright, glow);
    if (!f) {
      g.part('Crown');
      const antler = (c, p) => tuft(c, head, flip(p), [s, -0.5, 0.25], 12);
      g.surface('tip', () => {
        antler(bright, [
          [0.22, 2.004, 0.837, 0.113],
          [0.299, 2.262, 0.774, 0.104],
          [0.456, 2.378, 0.602, 0.083],
          [0.526, 2.524, 0.458, 0.067],
          [0.515, 2.636, 0.375, 0.056],
          [0.49, 2.731, 0.333, 0.039],
          [0.423, 2.822, 0.296, 0.003],
        ]);
        antler(glow, [
          [0.431, 2.375, 0.611, 0.068],
          [0.565, 2.395, 0.579, 0.067],
          [0.67, 2.466, 0.516, 0.056],
          [0.726, 2.575, 0.429, 0.041],
          [0.746, 2.716, 0.402, 0.003],
        ]);
        antler(bright, [
          [0.306, 2.273, 0.773, 0.072],
          [0.322, 2.355, 0.818, 0.065],
          [0.315, 2.418, 0.832, 0.055],
          [0.269, 2.57, 0.81, 0.004],
        ]);
      });
      antler('gold', [
        [0.254, 2.132, 0.801, 0.123],
        [0.264, 2.156, 0.799, 0.131],
        [0.278, 2.195, 0.794, 0.129],
        [0.283, 2.209, 0.791, 0.122],
      ]);
      g.gem(head, s * 0.277, 2.175, 0.925, 0.052, 'foam');
    } else if (s > 0) {
      g.part('Crown');
      petalPin(g, ear);
    }
  }
  plumeCoats(g,rig.brushes,f,{bright,mid,glow});
  sculptSpirit(g, brows, skull);
  saveModel(f ? 'Zhutang-Ink' : 'Yanzhou-Ink', g, colors, rig);
}
sculpt(false);
sculpt(true);
