// Tree frog. A dark lateral stripe passes through the iris and under
// the tympanum. Delicate fingers end in broad adhesive pads.
import {
  V,
  axisX,
  axisY,
  axisZ,
  loft,
  sweep,
  bead,
  mix,
  smooth,
  dye,
  rgb,
  sides,
  cos,
  sin,
  abs,
  min,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Clay } from './sculpt.mjs';
import { Fauna, rotate, pulse, arc, Q } from './rig.mjs';

export const amphibians = ['frog'];
const lime = rgb(0x72b343),
  reed = rgb(0x378348),
  pearl = rgb(0xffebad),
  cream = rgb(0xfff3d7);
const bark = rgb(0x53342a),
  dark = rgb(0x291f1e),
  shell = rgb(0xcc952d),
  coral = rgb(0xe9914d);
function trunk(b) {
  const { g } = b;
  const clay = new Clay();
  const head = b.joint('Head', [0, 0.433, 0.203], 'Body');
  const sac = b.joint('Throat', [0, 0.429, 0.424], head);
  clay.part([0, 0.347, -0.075], [0.351, 0.267, 0.578], 'Body', 0.066, -0.251);
  clay.part([0, 0.362, 0.042], [0.338, 0.278, 0.436], 'Body', 0.111, -0.262);
  clay.part([0, 0.512, 0.406], [0.405, 0.222, 0.385], head, 0.138, -0.142);
  clay.part([0, 0.534, 0.616], [0.331, 0.138, 0.247], head, 0.079, 0.047);
  clay.part([0, 0.389, 0.461], [0.324, 0.185, 0.274], sac, 0.068, -0.262);
  for (const s of sides) {
    clay.part([0.243 * s, 0.664, 0.536], [0.166, 0.17, 0.182], head, 0.052);
    clay.part([0.239 * s, 0.413, 0.279], [0.119, 0.157, 0.166], 'Body', 0.041);
  }
  const base = (p) => dye(reed, lime, smooth(0.098, 0.619, p.y) * (0.671 + 0.157 * sin(12 * p.x + 6 * p.z)));
  clay.make(g, (p) => dye(base(p), cream, smooth(0.35 + 0.139 * p.z, 0.253 + 0.131 * p.z, p.y)), {
    step: 0.017,
    triangles: 12700,
    relax: 7,
    slot: 35,
  });
  for (const s of sides) {
    const gaze = new V(s * 0.609, 0.224, 0.922).normalize();
    const right = axisY.clone().cross(gaze).normalize(),
      up = gaze.clone().cross(right);
    const at = new V(s * 0.28, 0.709, 0.632);
    const eye = b.joint('Eye' + s, at, head);
    loft(g, 19, 34, (t) => {
      const v = (t - 0.5) * 3.089;
      const center = at.clone().addScaledVector(up, 0.118 * sin(v));
      return {
        center,
        rim: (a) => {
          const x = cos(v) * cos(a),
            z = cos(v) * sin(a);
          const point = center
            .clone()
            .addScaledVector(right, x * 0.122)
            .addScaledVector(gaze, z * 0.109);
          return {
            point,
            skin: eye,
            color: dye(bark, shell, 0.46 - 0.41 * sin(v)),
            uv: [x, sin(v)],
            finish: [34, z >= 0 ? 1 : -1],
          };
        },
      };
    });
    // Raised ring of the tympanic membrane, tapering into the cheek.
    const ear = [0.383 * s, 0.517, 0.331];
    bead(g, ear, 0.079, 0.076, 0.029, head, (u, a) => dye(bark, lime, 0.21 + 0.094 * sin(a)), {
      up: axisY,
      right: axisZ,
      n: 17,
      steps: 11,
      slot: 36,
    });
    const rim = Array.from({ length: 23 }, (_, i) => {
      const a = (tau * i) / 22;
      return [0.387 * s, 0.518 + 0.071 * cos(a), 0.331 + 0.075 * sin(a), 0.009];
    });
    sweep(g, rim, head, (t) => dye(reed, pearl, 0.471 + 0.354 * cos(t * tau)), {
      n: 6,
      steps: 32,
      axis: axisX,
      slot: 36,
      cap: false,
    });
    const pit = [0.118 * s, 0.603, 0.831];
    bead(g, pit, 0.021, 0.012, 0.018, head, dark, { n: 10, steps: 6, slot: 3 });
  }
}
function pads(b, point, skin, side, front) {
  const total = front ? 4 : 5;
  const length = front ? [0.179, 0.264, 0.278, 0.204] : [0.101, 0.156, 0.197, 0.229, 0.165];
  for (let j = 0; j < total; j++) {
    const u = j / (total - 1),
      aim = (u - 0.48) * (front ? 1.831 : 1.157) + (front ? 0.051 : 0.216);
    const toe = (d, h, r, bend) => [
      point.x + side * ((u - 0.5) * 0.084 + d * length[j] * sin(aim)),
      h,
      point.z + d * length[j] * cos(aim) + bend,
      r,
      r * 0.76,
    ];
    const q = toe(1, 0.021, 0.013, 0);
    sweep(
      b.g,
      [
        toe(-0.092, 0.054, 0.016, 0),
        toe(0.223, 0.036, 0.019, 0),
        toe(0.584, 0.038, 0.014, -0.009),
        toe(0.789, 0.023, 0.012, 0.002),
        q,
      ],
      skin,
      (t, a) => dye(dye(lime, pearl, 0.529 + 0.336 * sin(a)), coral, smooth(0.293, 0.981, t) * 0.911),
      { n: 8, steps: 10, slot: 36, axis: axisY },
    );
    bead(b.g, q, 0.024, 0.018, 0.026, skin, (t) => dye(coral, pearl, 0.226 + 0.437 * t), {
      n: 10,
      steps: 6,
      slot: 36,
    });
  }
}
function limb(b, s, front) {
  const { g } = b;
  const pos = (x, y, z) => new V(x * s, y, z);
  const a = front ? pos(0.288, 0.427, 0.321) : pos(0.233, 0.309, -0.402);
  const e = front ? pos(0.439, 0.259, 0.237) : pos(0.433, 0.238, -0.045);
  const h = front ? pos(0.416, 0.054, 0.509) : pos(0.509, 0.106, -0.618);
  const p = front ? h : pos(0.311, 0.054, -0.207);
  const upper = b.joint((front ? 'Arm' : 'Thigh') + s, a, 'Body');
  const lower = b.joint((front ? 'Elbow' : 'Shin') + s, e, upper);
  const ankle = front ? null : b.joint('Hock' + s, h, lower);
  const tip = b.joint((front ? 'Hand' : 'Foot') + s, p, ankle ?? lower);
  const flesh = (a, d, keys, radii, lateral = 1, warm = 0.1, curve = [0, 0, 0]) => {
    const rows = radii.map((r, i) => {
      const t = i / (radii.length - 1);
      const q = a.clone().lerp(d, t);
      q.addScaledVector(new V(curve[0] * s, curve[1], curve[2]), sin(Math.PI * t));
      return [...q.toArray(), r * lateral, r];
    });
    sweep(
      g,
      rows,
      keys,
      (u, t, point) => {
        const color = dye(reed, lime, 0.498 + 0.362 * smooth(0.127, 0.378, point.y));
        return dye(color, pearl, warm + 0.631 * smooth(0.123, 0.03, point.y));
      },
      { n: 17, steps: 19, slot: 36, axis: axisX },
    );
  };
  if (front) {
    flesh(a, e, upper, [0.065, 0.078, 0.072, 0.062, 0.054]);
    flesh(e, h, lower, [0.054, 0.078, 0.079, 0.055, 0.036], 1.034, 0.226);
  } else {
    flesh(a, e, upper, [0.078, 0.148, 0.157, 0.132, 0.083], 0.921, 0, [-0.066, 0.051, 0]);
    flesh(e, h, lower, [0.077, 0.101, 0.106, 0.096, 0.065, 0.043], 0.672, 0.014, [0.108, -0.025, 0.012]);
    flesh(h, p, ankle, [0.043, 0.046, 0.045, 0.039, 0.034], 0.867, 0.117, [-0.073, -0.014, -0.018]);
  }
  const cap = front ? 0.059 : 0.081;
  bead(g, e, 0.931 * cap, cap, cap, lower, (t, a) => dye(reed, lime, 0.466 + 0.366 * t), {
    slot: 36,
    n: 13,
    steps: 8,
  });
  if (ankle) bead(g, h, 0.043, 0.047, 0.048, ankle, lime, { slot: 36, n: 13, steps: 8 });
  bead(g, p, 0.061, 0.041, 0.063, tip, (t) => dye(pearl, lime, t), { slot: 36, n: 13, steps: 7 });
  pads(b, p, tip, s, front);
  b.legs.push({ s, front, a, e, h, p, upper, lower, ankle, tip });
}

const delta = (a, b, p, q) =>
  new Q().setFromUnitVectors(b.clone().sub(a).normalize(), q.clone().sub(p).normalize());
// The plantar pads stay planted during recoil. Only after the heel lifts
// do the thigh, shin, foot and toes unfold in sequence behind the body.
function poseLimb(frame, leg, t, rise) {
  const { a, e, h, p, front, s, upper, lower, ankle, tip } = leg;
  const { p: origin, q } = frame.world('Body');
  const start = a.clone().sub(frame.b.pose.get('Body')).applyQuaternion(q).add(origin);
  const armUp = arc(t, 0.1, 0.231, 0.574, 0.808);
  const rebound = arc(t, 0.482, 0.737, 0.772, 0.909);
  const through = arc(t, 0.084, 0.223, 0.37, 0.564);
  const path = 3.456 * leapPath(t);
  const before = 1 - smooth(0.116, 0.283, t),
    after = smooth(0.702, 0.81, t);
  const brace = arc(t, 0.53, 0.683, 0.728, 0.822);
  const ankleLift = arc(t, 0.118, 0.256, 0.53, 0.807);
  const kick = arc(t, 0.189, 0.419, 0.522, 0.778);
  const met = ankleLift * 1.782 + 0.754 * kick;
  const toes = arc(t, 0.138, 0.352, 0.511, 0.801) * 2.526;
  const q2 = rotate(met, -0.124 * s * kick);
  const q3 = rotate(front ? 0.735 * armUp + 0.171 * brace : toes, (front ? 0.394 * armUp : -0.17 * kick) * s);
  const end = h.clone();
  if (front) {
    const stretch = -0.1 * through + 0.25 * rebound;
    end.z += mix(mix(stretch, -path, before), 3.456 - path, after);
    end.x += 0.144 * armUp + 0.071 * brace;
    end.y += armUp * (rise + 0.037) + 0.086 * brace;
  } else {
    end.add(new V(0.021 * s * ankleLift, 0.179 * ankleLift, -0.147 * ankleLift));
    const extension = arc(t, 0.174, 0.399, 0.579, 0.821);
    const chase = new V(0.382 * s, start.y - 0.436, start.z - 0.817);
    end.lerp(chase, extension);
    end.y += 0.12 * arc(t, 0.451, 0.674, 0.723, 0.857);
    const touch = p.z + 0.223 * (1 - cos(toes)) - path - p.clone().sub(h).applyQuaternion(q2).z;
    end.z = mix(end.z, touch, smooth(0.248, 0.167, t));
    end.x += 0.064 * s * pulse(t, 0.207, 0.074);
  }
  // The longest toe defines a rolling contact point. The foot rocks
  // about the pad during the push. Reserve a little skin under the joint.
  const low = (q, d) => max(0.054, d * sin(q) + 0.027 + 0.028 * cos(q));
  const wrist = front ? low(0.735 * armUp + 0.171 * brace, 0.269) : low(toes, 0.225);
  const pad = front ? 0 : p.clone().sub(h).applyQuaternion(q2).y;
  const extra = front
    ? 0
    : 0.276 * arc(t, 0.184, 0.322, 0.354, 0.468) + 0.496 * arc(t, 0.456, 0.571, 0.615, 0.874);
  const limit = wrist - pad + extra;
  const blur = front ? 0.036 * brace : 0.078 * ankleLift;
  end.y = max(end.y, limit) + 0.25 * blur * max(0, 1 - abs(end.y - limit) / max(0.00001, blur)) ** 2;
  const d = end.clone().sub(start),
    len = d.length();
  d.normalize();
  const l = a.distanceTo(e),
    r = e.distanceTo(h);
  const u = min(l + r - 0.005, max(abs(r - l) + 0.004, len));
  const x = (l * l - r * r + u * u) / (2 * u);
  const rest = h.clone().sub(a).normalize();
  const pole = e.clone().sub(a);
  pole.addScaledVector(rest, -pole.dot(rest)).normalize();
  pole.applyQuaternion(new Q().setFromUnitVectors(rest, d));
  if (!front) pole.applyAxisAngle(d, -0.108 * s * pulse(t, 0.215, 0.084));
  const middle = start
    .clone()
    .addScaledVector(d, x)
    .addScaledVector(pole, Math.sqrt(max(0.00003, l * l - x * x)));
  const ik0 = delta(a, e, start, middle),
    ik1 = delta(e, h, middle, end);
  const q0 = ik0,
    q1 = ik1;
  const joint = e.clone().sub(a).applyQuaternion(q0).add(start);
  const second = h.clone().sub(e).applyQuaternion(q1).add(joint);
  const sole = p.clone().sub(h).applyQuaternion(q2).add(second);
  frame.place(upper, start, q0);
  frame.place(lower, joint, q1);
  if (ankle) frame.place(ankle, second, q2);
  frame.place(tip, sole, q3);
}
// Match the field's 1.05 metre leap. Tangential velocity rises as the
// legs unfold, remains constant in the air, then decays after contact.
function leapPath(t) {
  if (t < 0.093) return 0;
  if (t < 0.235) return (t - 0.093) ** 2 / (2 * 0.142 * 0.647);
  if (t < 0.714) return (t - 0.164) / 0.647;
  return t < 0.908 ? 1 - (0.908 - t) ** 2 / (2 * 0.194 * 0.647) : 1;
}
function leapHeight(t) {
  if (t < 0.101) return -0.021 * smooth(0, 0.101, t);
  if (t < 0.18) {
    const v = (t - 0.101) / 0.079;
    return mix(-0.021, 0.251, smooth(0, 1, v)) + 0.397 * (v * v * v - v * v);
  }
  if (t < 0.822) {
    const v = (t - 0.18) / 0.642;
    return mix(0.251, 0.067, v) + 3.171 * v * (1 - v);
  }
  if (t < 0.897) {
    const v = (t - 0.822) / 0.075;
    return mix(0.067, -0.024, smooth(0, 1, v)) - 0.357 * v * (1 - v) ** 2;
  }
  return -0.024 * smooth(1, 0.897, t);
}
function animate(b) {
  for (const [name, duration, n] of [
    ['Idle', 3.916, 117],
    ['Hop', 0.692, 136],
  ]) {
    b.add(name, duration, n, (frame, u, beat) => {
      const idle = name === 'Idle',
        t = idle ? 0 : u;
      const rise = idle ? 0.011 * sin(beat * 2) : leapHeight(t);
      const pitch = idle
        ? -0.021 * sin(beat * 2)
        : -0.319 * arc(t, 0.058, 0.267, 0.294, 0.557) + 0.256 * arc(t, 0.41, 0.663, 0.787, 0.913);
      frame.offset('Body', 0, rise, 0);
      frame.spin('Body', pitch);
      frame.spin(
        'Head',
        idle ? 0.049 * sin(beat) : -0.228 * pitch,
        idle ? 0.193 * (pulse(u, 0.237, 0.17) - 0.69 * pulse(u, 0.603, 0.111)) : 0,
      );
      const throat = idle ? 0.372 + 0.572 * sin(beat * 3 + 0.52 * sin(beat * 2)) : 0.273 + pitch;
      frame.size('Throat', 1 + 0.046 * throat, 1 + 0.223 * throat, 1 + 0.104 * throat);
      const blink = idle ? pulse(u, 0.715, 0.044) : 0.644 * pulse(u, 0.835, 0.07);
      frame.size('Lids', 1, 1 - 0.985 * blink, 1);
      for (const s of sides) frame.offset('Eye' + s, -s * 0.021 * blink, -0.023 * blink, -0.024 * blink);
      for (const leg of b.legs) poseLimb(frame, leg, t, rise);
    });
  }
}
export function makeFrog(id) {
  const b = new Fauna(id, [0, 0.371, -0.026], {
    hopPath: Array.from({ length: 69 }, (_, i) => +leapPath(i / 68).toFixed(6)),
  });
  b.legs = [];
  trunk(b);
  for (const s of sides) {
    limb(b, s, true);
    limb(b, s, false);
  }
  animate(b);
  return b;
}
