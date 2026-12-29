import * as T from 'three';
import type { Light } from './light';
import { Craft, tau, type XYZ } from './craft';
import { foldedFish, foldedBoat } from './keepsakes';
import { bowlPoint } from './bronze-bell';
import {
  brokenRay,
  DIAL_DIVISIONS,
  GLASS_Y,
  GLASS_Z,
  railSide,
  WATER_TOP,
  REFLECTED_LAYER,
  type Observation,
} from './observation';

const pearl = 0xffecb8,
  gold = 0xffb05b,
  sea = 0x43dbc8;
const ease = (value: number) => T.MathUtils.smoothstep(value, 0, 1);

type View = (t: number, lit: boolean) => void;

function atBell(fx: Light, o: Observation): View {
  const bell = fx.scene.getObjectByName('bronze-bell')!;
  const m = new Craft();
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    const point = bowlPoint(a, 0.9, -2.289, 0.189);
    m.rod(i % 4 ? sea : pearl, point, bowlPoint(a + 0.068, 0.9, -2.289, 0.189), 0.023, 0.023, 4);
  }
  const stroke = m.mount(bell, fx.luminous);
  const count = stroke.geometry.getAttribute('position').count;
  for (const s of [-1, 1]) m.rod(gold, [s * 0.022, -0.657, 0], [s * 0.135, -0.67, 0], 0.016);
  const bite = m.mount(bell, fx.luminous);
  const fish = [foldedFish(bell, fx.luminous, true), foldedFish(bell, fx.luminous, false)];
  const wave = new T.Mesh(
    new T.RingGeometry(0.956, 1, 64),
    new T.MeshBasicMaterial({ color: 0x9bfefe, transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  wave.rotation.x = -Math.PI * 0.5;
  wave.position.set(o.tile.x, o.tile.y + 0.045, o.tile.z);
  fx.scene.add(wave);
  return (t, lit) => {
    const charge = o.active ? 1 : o.charge;
    const span = lit ? Math.max(1, Math.floor(charge * 48)) : 0;
    stroke.visible = bite.visible = lit;
    stroke.geometry.setDrawRange(0, (span * count) / 48);
    const fall = ease(o.age / 2.63);
    for (let i = 0; i < 2; i++) {
      const { fish: f, tail } = fish[i]!,
        u = t * 1.75 + i * Math.PI;
      f.visible = charge > 0.03;
      if (!f.visible) continue;
      const r = 0.229 + charge * 0.156 + 0.109 * ease(o.age / 0.9) + 0.81 * ease((o.age - 1.15) / 1.35);
      f.position.set(
        r * Math.cos(u),
        -1.07 - 0.43 * charge - 1.92 * fall + 0.114 * Math.sin(t * 3.2 + i),
        r * Math.sin(u),
      );
      f.rotation.set(0.08 * Math.sin(u), -u + 0.22 * Math.sin(t * 6 + i), 0.18 * Math.cos(u));
      f.scale.setScalar(0.1 + 0.754 * charge);
      tail.rotation.y = 0.47 * Math.sin(t * 8.7 + 2 * i);
    }
    wave.visible = o.active;
    if (o.active) {
      const pulse = (o.age * 0.52) % 1;
      wave.material.opacity = 0.64 * Math.sin(Math.PI * pulse) * (o.age < 4 ? 1 : 0.3);
      wave.scale.setScalar(0.86 + pulse * 1.68);
    }
  };
}

function onCourt(fx: Light, o: Observation, root: T.Group): View {
  const m = new Craft();
  const point = (r: number, a: number, h = 0.046): XYZ => [Math.sin(a) * r, h, Math.cos(a) * r];
  const gap = brokenRay(o.tile);
  const track = (r: number, w: number, y: number, c: number) =>
    m.shape(new T.TorusGeometry(r, w, 5, 100), c, 0, y, 0, Math.PI / 2);
  m.lathe(
    0x5d3125,
    0,
    0,
    0,
    [
      [2.64, -0.014],
      [2.617, 0.031],
      [1.21, 0.031],
      [1.18, 0],
    ],
    104,
  );
  track(2.62, 0.021, 0.035, 0xd88e49);
  track(2.51, 0.012, 0.039, 0x975536);
  track(1.215, 0.021, 0.035, 0xf6c97b);
  track(1.35, 0.012, 0.035, 0xa6723f);
  // Each season scored a different depth. Leave this year's inner half blank.
  for (let i = 0; i < DIAL_DIVISIONS; i++) {
    const a = (i * tau) / DIAL_DIVISIONS;
    const missing = Math.cos(a - gap) > 0.99996;
    if (missing) continue;
    const outer = 2.49,
      len = i % 15 ? (i % 5 ? 0.12 + 0.39 * (0.5 + 0.5 * Math.sin(i * 0.718)) : 0.62) : 0.94;
    m.box(
      i % 5 ? 0xcf9357 : 0xffda83,
      Math.sin(a) * (outer - len / 2),
      0.044,
      Math.cos(a) * (outer - len / 2),
      i % 5 ? 0.022 : 0.047,
      0.019,
      len,
      a,
    );
    if (i % 15 === 0)
      m.shape(new T.OctahedronGeometry(0.072).scale(0.72, 0.38, 1.84), 0x7fbca7, ...point(1.506, a), 0, a);
  }
  m.mount(root, fx.stone);
  m.rod(gold, point(1.887, gap, 0.079), point(2.574, gap, 0.079), 0.056, 0.062, 6);
  for (const s of [-1, 1]) m.rod(pearl, point(2.33, gap + s * 0.075, 0.081), point(2.55, gap, 0.081), 0.018);
  const cut = m.mount(root, fx.luminous);
  // A planar wedge on the brass plate swings with the observer's stance.
  m.quad(
    0x24162a,
    [-0.079, 0.068, 1.26],
    [0.079, 0.068, 1.26],
    [0.184, 0.068, 2.524],
    [-0.184, 0.068, 2.524],
  );
  m.rod(0x9c5560, [0, 0.071, 1.26], [0, 0.071, 1.93], 0.022, 0.03);
  const shadow = m.mount(root, fx.luminous);
  m.rod(pearl, point(1.235, gap, 0.083), point(1.94, gap, 0.083), 0.052, 0.069);
  m.shape(new T.OctahedronGeometry(0.084).scale(1, 0.78, 1.38), pearl, ...point(1.883, gap, 0.097), 0, gap);
  const joint = m.mount(root, fx.luminous);
  for (let i = 1; i <= 72; i++) {
    const a = gap + (tau * i) / 72;
    m.rod(i % 6 ? gold : pearl, point(1.34, a, 0.063), point(1.34, a + 0.046, 0.063), 0.021);
    m.rod(i % 6 ? gold : pearl, point(2.65, a, 0.058), point(2.65, a + 0.053, 0.058), 0.031);
  }
  const finished = m.mount(root, fx.luminous);
  const total = finished.geometry.getAttribute('position').count;
  return (t, lit) => {
    const p = fx.camera.position;
    const near = Math.hypot(p.x - o.tile.x, p.z - o.tile.z);
    shadow.visible = lit && !o.active && near > 1 && near < 4.36;
    shadow.rotation.y = o.aligned ? gap : o.shadow;
    cut.visible = lit;
    cut.position.y = o.active ? 0 : 0.018 * Math.sin(4.2 * t);
    joint.visible = o.aligned || o.active;
    finished.visible = o.active;
    if (o.active) finished.geometry.setDrawRange(0, (Math.round(72 * ease(o.age / 1.46)) * total) / 72);
  };
}

function waterLantern(fx: Light, parent: T.Group, phantom = false) {
  const lantern = new T.Group(),
    m = new Craft();
  const copper = 0xc07b49,
    enamel = 0x445878;
  parent.add(lantern);
  if (!phantom) {
    m.lathe(
      enamel,
      0,
      0,
      0,
      [
        [0.42, -1.75],
        [0.51, -0.97],
        [0.3, -0.89],
        [0.21, -0.8],
        [0.195, -0.61],
        [0.256, -0.54],
        [0.248, -0.459],
      ],
      12,
    );
    m.lathe(
      copper,
      0,
      0,
      0,
      [
        [0.26, -0.56],
        [0.42, -0.445],
        [0.449, -0.407],
        [0.355, -0.374],
      ],
      12,
    );
  }
  m.lathe(
    phantom ? 0xff967f : 0x503551,
    0,
    0,
    0,
    [
      [0.41, 0.31],
      [0.515, 0.347],
      [0.55, 0.4],
      [0.406, 0.427],
      [0.25, 0.525],
      [0.107, 0.69],
      [0, 0.745],
    ],
    16,
    0.14,
  );
  m.lathe(
    copper,
    0,
    0,
    0,
    [
      [0.42, -0.402],
      [0.4, -0.357],
      [0.32, -0.324],
    ],
    12,
  );
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6,
      x = Math.sin(a),
      z = Math.cos(a);
    m.rod(enamel, [x * 0.32, -0.344, z * 0.32], [x * 0.32, 0.321, z * 0.32], 0.034, 0.037);
  }
  m.mount(lantern, fx.stone);
  m.lathe(
    phantom ? 0x92ffdc : 0xffca84,
    0,
    0,
    0,
    [
      [0.302, -0.346],
      [0.343, -0.257],
      [0.343, 0.246],
      [0.295, 0.364],
    ],
    12,
  );
  m.shape(new T.OctahedronGeometry(0.117).scale(0.8, 1.74, 0.8), pearl, 0, 0.764, 0);
  for (let j = 0; j < 6; j++) {
    const a = (tau * (j + 0.5)) / 6,
      x = Math.sin(a),
      z = Math.cos(a);
    m.shape(
      new T.TorusGeometry(0.143, 0.02, 4, 22),
      phantom ? 0x258090 : 0xac4356,
      0.347 * x,
      0,
      0.347 * z,
      0,
      a,
    );
    m.shape(new T.CircleGeometry(0.125, 18), 0xfff7d7, 0.35 * x, 0, 0.35 * z, 0, a);
  }
  m.mount(lantern, fx.luminous);
  return lantern;
}

function atRail(fx: Light, o: Observation, root: T.Group): View {
  const { y } = o.tile;
  const side = railSide(o.tile);
  // These two towers and the centre light are deliberately separated by
  // an unbridged cell beyond the island. Only the reflected camera sees three.
  for (const s of [-1, 1]) {
    const lamp = waterLantern(fx, root);
    lamp.position.set(side + s * 2.16, GLASS_Y - y, GLASS_Z - 0.6);
    lamp.scale.set(0.93, 1, 0.93);
  }
  const hidden = waterLantern(fx, root, true);
  hidden.traverse((k) => k.layers.set(REFLECTED_LAYER));
  const m = new Craft();
  const wet = new T.Group();
  root.add(wet);
  const footprints = 19;
  for (let i = 0; i < footprints; i++) {
    const s = i % 2 ? 1 : -1;
    // Lead around the outermost lamp instead of straight through its stand.
    const x = side * ease((i - 1) / 15) + s * 0.108 + 0.087 * Math.cos(i * 0.4);
    const z = 1.17 - 0.506 * i;
    // Both planks of this pier are level (rows 3 and 2).
    const h = 0.018;
    const direction = 0.19 * s;
    // A heel, ball and five diminishing toe prints. A droplet catches
    // the light beside each footprint.
    m.shape(
      new T.CircleGeometry(0.079, 10).scale(0.77, 1.03, 1),
      0x4f979a,
      x,
      h,
      z + 0.069,
      -Math.PI / 2,
      0,
      direction,
    );
    m.shape(
      new T.CircleGeometry(0.094, 12).scale(0.93, 1.12, 1),
      0x65c6be,
      x + 0.017 * s,
      h + 0.001,
      z - 0.05,
      -Math.PI / 2,
      0,
      direction,
    );
    for (let j = 0; j < 5; j++) {
      const r = 0.0256 - j * 0.00295;
      m.shape(
        new T.CircleGeometry(r, 8),
        0xa5f5ea,
        x + s * (-0.041 + j * 0.041),
        h,
        z - 0.188 + j * 0.01,
        -Math.PI / 2,
      );
    }
    m.shape(new T.CircleGeometry(0.017, 7), pearl, x + s * 0.142, h, z + 0.027, -Math.PI / 2);
  }
  const steps = m.mount(wet, fx.luminous);
  const count = steps.geometry.getAttribute('position').count;
  // Folded paper boat. It crosses the gap under the visitor's outstretched gaze.
  const boat = foldedBoat(root, fx.luminous);
  const wake = new T.Mesh(
    new T.RingGeometry(0.96, 1, 48),
    new T.MeshBasicMaterial({
      color: 0xc4faff,
      opacity: 0.61,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
    }),
  );
  wake.rotation.x = -Math.PI / 2;
  root.add(wake);
  return (t, lit) => {
    wet.visible = lit;
    steps.geometry.setDrawRange(
      0,
      (Math.min(footprints, 1 + Math.floor(o.lightAge * 8)) * count) / footprints,
    );
    const pull = ease(o.age / 3.15);
    hidden.position.set(side, GLASS_Y - y + 0.07 * Math.sin(2 * t), GLASS_Z);
    hidden.scale.setScalar(1.07 - 1.06 * ease(o.age / 0.92));
    hidden.visible = lit && o.age < 0.92;
    boat.visible = wake.visible = o.active;
    if (!o.active) return;
    boat.scale.setScalar(ease(o.age / 0.72));
    boat.position.set(
      side + 0.36 * Math.sin(pull * 3.32) + 0.08 * Math.cos(0.67 * t),
      WATER_TOP - y + 0.003 + 0.01 * Math.sin(2.8 * t),
      GLASS_Z + 1.9 * pull,
    );
    boat.rotation.set(
      0.022 * Math.cos(t),
      0.36 + pull * 1.14 + 0.07 * Math.sin(t),
      0.067 * Math.sin(t * 2.1),
    );
    const pulse = (o.age * 0.72) % 1;
    wake.position.set(boat.position.x, WATER_TOP - y + 0.011, boat.position.z - 0.25);
    wake.material.opacity = 0.59 * Math.sin(Math.PI * pulse);
    wake.scale.setScalar(0.35 + pulse * 1.43);
  };
}

export function observationArt(fx: Light, o: Observation): View {
  if (o.variant === 0) return atBell(fx, o);
  const root = new T.Group();
  root.name = o.variant === 1 ? 'shadow-dial' : 'moon-pier';
  const { x, y, z } = o.tile;
  root.position.set(x, y, z);
  fx.scene.add(root);
  const tick = o.variant === 1 ? onCourt(fx, o, root) : atRail(fx, o, root);
  return (t, lit) => {
    root.visible = root.position.distanceToSquared(fx.camera.position) < 53 ** 2;
    if (root.visible) tick(t, lit);
  };
}
