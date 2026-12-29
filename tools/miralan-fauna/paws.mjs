import {
  V,
  rgb,
  sweep,
  loft,
  bead,
  abs,
  sat,
  smooth,
  max,
  min,
  mix,
  sin,
  cos,
  weights,
  dye,
  wash,
  sides,
  axisX,
} from '../miralan-herd/carve.mjs';
import { Clay } from './sculpt.mjs';
import { rotate, loop, Q } from './rig.mjs';
import { milk, charcoal, rose } from './fur.mjs';

export function paws(m, b, l) {
  const g = b.g,
    {
      side,
      front,
      leg: [a, e, c, d, p],
      keys,
    } = l;
  const { base, ink, boar, hare, mouse, cat, panda } = b;
  const [thigh, elbow, wrist, ankle, r] = b.shape;
  const size = front ? 1 : hare ? 1.461 : boar ? 1.17 : panda ? 0.94 : cat ? 1.33 : 1.22;
  const paw = hare && !front ? 0.98 : mouse ? 0.68 : 1;
  const foot = keys.at(-1);
  // Scapular and thigh masses ride over the thorax. Their trailing
  // edge must be able to slide over the flank during the extended bound.
  const stock = front ? 0.837 : 0.876;
  const root = a.clone();
  root.x *= front ? (hare ? 0.49 : 0.711) : b.dog || boar ? 0.84 : 0.87;
  if (front) root.z -= thigh * 0.178;
  m.along(root, e, thigh * size, elbow * size, keys[0], 0.076, stock);
  const belly = root.clone().lerp(e, 0.391);
  if (!front || b.dog || panda) {
    const vol = thigh * size * 0.919;
    m.part(belly, [vol * stock, vol * 1.28, vol], keys[0], 0.058);
  }
  const shin = (p) =>
    weights(
      keys[0],
      keys[1],
      smooth(0.171, 0.662, p.clone().sub(e).dot(c.clone().sub(e)) / c.distanceToSquared(e)),
    );
  m.along(e, c, elbow * size * 0.98, wrist * paw, shin, 0.039, 0.951);
  m.along(c, d, wrist * paw, ankle * paw, keys[2], 0.028, 0.931);
  m.along(d, p, ankle * paw, r * 0.661, keys[3], 0.028);
  if (boar) {
    for (const s of sides) {
      const center = p.clone().add(new V(0.033 * s, -0.011, 0.033));
      const rows = [
        [0.002, 0.033, 0.079, 0.023],
        [0.009, 0.033, 0.081, 0.018],
        [0.044, 0.031, 0.071, 0.001],
        [0.073, 0.028, 0.058, -0.005],
        [0.095, 0.02, 0.042, -0.019],
      ];
      loft(g, rows.length - 1, 10, (t, i) => {
        const [y, w, len, z] = rows[i];
        const mid = center.clone();
        mid.y = y;
        mid.z += z;
        return {
          center: mid,
          rim: (a) => {
            const point = mid.clone().add(new V(cos(a) * w, 0, sin(a) * len));
            const color = dye(charcoal, rgb(0x594239), 0.764 * sin(t * 3.16));
            return { point, color, skin: foot, uv: [point.x, point.y], finish: [3, 0.425] };
          },
        };
      });
    }
    return;
  }
  let tone = mouse ? rose : panda ? ink : milk;
  const z = hare && !front ? 0.084 : panda ? 0.062 : 0.043;
  const broad = hare && !front ? 1.309 : 1;
  bead(
    g,
    p.clone().add(new V(0, 0, z * 0.37)),
    r,
    p.y - 0.001,
    r * 1.32 * broad,
    foot,
    (u) => wash(tone, 0.667 + 0.387 * u),
    { n: 11, steps: 6 },
  );
  const count = mouse || panda ? 5 : 4;
  for (let i = 0; i < count; i++) {
    const j = (2 * i) / (count - 1) - 1;
    const x = p.x + j * r * 0.772;
    const at = p.z + r * (0.89 - 0.247 * j * j) * broad + z * 0.371;
    if (mouse) {
      const path = [
        [x, 0.039, at - 0.019, 0.011],
        [x + j * 0.015, 0.027, at + 0.021, 0.011],
        [x + j * 0.031, 0.013, at + 0.067 - 0.023 * j * j, 0.008],
        [x + j * 0.036, 0.006, at + 0.081 - 0.023 * j * j, 0.003],
      ];
      sweep(g, path, foot, (u) => dye(rose, milk, 0.48 * u), { steps: 5, n: 5, slot: 3, shine: 0.187 });
    } else {
      const length = r * (hare ? 0.71 : 0.533);
      const h = 0.645 * p.y;
      bead(g, [x, h + 0.001, at], r * 0.332, h, length, foot, (u) => wash(tone, 0.869 + 0.151 * u), {
        n: 7,
        steps: 4,
      });
      if (panda || b.dog) {
        const path = [
          [x, 0.052, at + length * 0.48, 0.013],
          [x, 0.035, at + length, 0.013],
          [x, 0.012, at + length + 0.019, 0.001],
        ];
        sweep(g, path, foot, panda ? rgb(0x856550) : rgb(0x5c4540), { steps: 4, n: 5, slot: 3 });
      }
    }
  }
}
export function makeLegs(b, fore, hind, paint, trunk) {
  for (const side of sides)
    for (const front of [true, false]) {
      const [x, ...knots] = front ? fore : hind;
      const leg = knots.map(([y, z, w]) => new V(side * (w ?? x), y, z));
      const labels = front
        ? ['Arm', 'Elbow', 'Carpus', 'Pastern', 'Hand']
        : ['Thigh', 'Stifle', 'Hock', 'Fetlock', 'Foot'];
      const keys = leg.map((p, i) => b.joint(labels[i] + side, p, i ? labels[i - 1] + side : 'Body'));
      const l = { side, front, leg, keys };
      const m = new Clay();
      paws(m, b, l);
      const from = b.g.p.length;
      m.make(b.g, paint, {
        step: b.mouse ? 0.013 : b.hare || b.dog ? 0.015 : 0.02,
        triangles: b.mouse ? 1470 : 2110,
        relax: b.hare && !front ? 34 : 12,
        slot: b.hare || b.mouse || b.boar ? 24 : 16,
      });
      soften(b.g, l, from, trunk, b);
      b.legs.push(l);
    }
}

function swing(b, l, u, fast) {
  const { front, side } = l;
  const bound = b.hare || (b.mouse && fast);
  const phase = bound
    ? (front ? 0.354 : 0.705) + (side > 0 ? (front ? 0.063 : 0.019) : 0)
    : fast
      ? (front ? 0.306 : 0.693) + (side > 0 ? 0.096 : 0)
      : (front ? 0.241 : 0) + (side > 0 ? 0.5 : 0);
  const contact = bound ? (fast ? 0.217 : 0.313) : fast ? 0.216 : b.panda ? 0.692 : 0.611;
  const motion = b.extras.strideLength[fast ? 1 : 0],
    t = loop(u - phase + 0.5) - 0.5;
  const offset = front ? 0.017 : bound ? 0.024 : 0;
  if (abs(t) <= 0.5 * contact) return { reach: -t * motion + offset, lift: 0, roll: 0, flex: 0 };
  const f = sat((loop(t) - 0.5 * contact) / (1 - contact)),
    v = 1 - f;
  const outward = front ? smooth(0.392, 0.669, f) : smooth(0.698, 0.32, f);
  const strength = fast ? (b.mouse ? 0.092 : b.hare ? 0.143 : b.panda ? 0.089 : 0.13) : bound ? 0.088 : 0;
  const arch = max(0, sin(Math.PI * f)),
    early = sin(2 * Math.PI * f);
  const reach =
    motion *
      (contact * (smooth(0, 1, f) - 0.5) -
        (1 - contact) * (f * v ** 4 - v * f ** 4) -
        strength * early * outward * smooth(0, 0.237, min(f, v))) +
    offset;
  const scale = b.mouse ? 0.56 : b.hare ? 0.824 : 1;
  const lift =
    (fast ? 0.203 : bound ? 0.139 : b.panda ? 0.092 : 0.103) * scale * arch ** 1.53 * (1 + 0.184 * early) +
    (fast ? 0.12 : 0) * scale * early ** 2 * outward;
  if (fast && b.hare && !front) {
    // The spring comes from unfolding the tarsus. The toes trail far
    // behind the rump, then swing around the outside of the forepaws.
    const stretch = smooth(0.002, 0.236, f) * smooth(0.561, 0.241, f);
    const straight = smooth(0.014, 0.212, f) * smooth(0.485, 0.231, f);
    return {
      reach: reach - 0.272 * stretch - 0.074 * smooth(0.44, 0.641, f) * smooth(0.966, 0.799, f),
      lift: arch ** 1.51 * 0.104 + 0.015 * stretch,
      roll: 2.468 * stretch,
      trail: straight,
      flex: arch ** 1.651 * 0.554,
    };
  }
  const trail = fast && b.mouse && !front ? smooth(0, 0.789, arch) * smooth(0.483, 0.269, f) : 0;
  const tilt =
    trail * (b.hare ? 2.57 : 1.993) +
    (fast ? 0.652 : 0.376) * arch ** 1.71 * (1 - 1.174 * smooth(0.361, 0.824, f));
  return { reach, lift, roll: tilt, trail, flex: scale * arch ** 1.824 * (fast ? 0.66 : 0.912) };
}

export function animatePaws(b, frame, mode, u, beat) {
  const turn = mode === 'Turn_Right' ? 1 : mode === 'Turn_Left' ? -1 : 0;
  const fast = mode === 'Gallop',
    moving = fast || mode === 'Walk' || !!turn,
    bound = (b.hare || (b.mouse && fast)) && moving && !turn;
  const breathe = sin(beat),
    slow = sin(beat * 2);
  const bounce = bound
    ? (b.hare ? (fast ? 0.135 : 0.069) : 0.047) * cos(beat - 0.188)
    : fast
      ? 0.058 * cos(beat - 0.249)
      : moving
        ? 0.012 * cos(beat * 2)
        : 0.003 * breathe;
  const x = b.panda ? 0.047 : 0.014;
  const pitch = bound
    ? (b.hare ? 0.182 : 0.106) * sin(beat - 0.031)
    : fast
      ? 0.119 * sin(beat - 0.36)
      : moving
        ? 0.009 * slow
        : 0.006 * breathe;
  const sway = moving && !bound ? sin(beat - 0.294) : 0;
  const q = rotate(pitch, 0, x * sway);
  const root = b.pose
    .get('Body')
    .clone()
    .add(new V(sway * x, bounce - (moving ? 0.01 : 0), 0));
  if (!b.cat) frame.place('Body', root, q);
  else frame.offset('Neck', 0, 0.006 * breathe, 0);
  if (!b.cat)
    for (const l of b.legs) {
      const step = turn
        ? swivel(b, l, u, turn)
        : moving
          ? swing(b, l, u, fast)
          : { reach: 0, lift: 0, roll: 0, flex: 0 };
      stepLeg(frame, b, l, root, q, step, bound || fast);
    }
  return { moving, fast, pitch, sway, bounce, slow };
}

// A sliding shoulder, hinged elbow and articulated ankle. The tip follows
// a constant-speed contact track. In flight, the wrist is allowed to lag
// behind it before the digits uncurl and take weight again.
function stepLeg(frame, b, l, root, q, step, run) {
  const {
    front,
    side,
    leg: [a, e, c, d, f],
    keys,
  } = l;
  const { reach, lift, roll, flex, trail = 0 } = step;
  const hindHare = b.hare && !front,
    sz = b.mouse ? 0.53 : b.hare ? 0.768 : 1;
  const upper = a.distanceTo(e),
    lower = e.distanceTo(c),
    long = d.distanceTo(c);
  const outer = hindHare ? 0.141 : b.hare ? -0.065 : front ? -0.038 : 0.068;
  const dx = side * (run ? outer : 0) * sz;
  const toes = b.panda ? 0.205 : b.mouse ? 0.103 : hindHare ? 0.212 : 0.131;
  const point = f
    .clone()
    .add(new V(step.lateral ?? dx, lift + toes * abs(sin(roll)) + f.y * (abs(cos(roll)) - 1), reach));
  const shoulder = a.clone().sub(b.pose.get('Body')).applyQuaternion(q).add(root);
  shoulder.z += reach * (front ? 0.299 : 0.171);
  const bend = roll * (hindHare ? 1 : 0.816) - flex * 0.136;
  const hook = point.clone().add(d.clone().sub(f).applyAxisAngle(axisX, bend));
  const pitch = (a, b) => Math.atan2(a.z - b.z, a.y - b.y);
  const collect = front
    ? (run ? 0.791 : 0.375) * flex * smooth(0.411, 0.001, reach)
    : -(run ? 0.616 : 0.321) * flex * smooth(-0.378, -0.016, reach);
  const aiming = pitch(shoulder, hook);
  const resting = pitch(c, d);
  const stride = reach / (sz * (hindHare ? 1.426 : 1));
  const pull = front ? 1.624 : 0.963;
  let shin = resting - pull * stride + collect;
  const project = (axis) => hook.clone().add(new V(0, long * cos(axis), long * sin(axis)));
  const over = project(shin).distanceTo(shoulder) - upper - lower;
  shin = mix(shin, aiming, smooth(-0.017, 0.155 * sz, over) * 0.834);
  if (hindHare) shin = mix(shin, aiming - 0.107, trail);
  const wrist = project(shin);
  if (hindHare) {
    const gap = 0.171 + wrist.y - shoulder.y;
    const shrink = gap <= -0.057 ? 0 : gap > 0.057 ? gap : (gap + 0.057) ** 2 / 0.228;
    wrist.y -= shrink;
    hook.y -= shrink;
    point.y -= shrink;
  }
  const to = wrist.clone().sub(shoulder),
    distance = to.length();
  const maxReach = upper + lower - 0.009 * sz;
  const minReach = abs(upper - lower) + 0.041 * sz;
  const range = Math.min(maxReach, Math.max(minReach, distance));
  to.normalize();
  const adjust = distance - range;
  if (adjust > 0) {
    const give = sz * (front ? 0.071 : 0.056);
    const limit = mix(adjust, give, smooth(give, give + 0.09, adjust) * smooth(0.017, 0.074, lift));
    shoulder.addScaledVector(to, limit);
    for (const v of [wrist, hook, point]) v.addScaledVector(to, limit - adjust);
  } else if (adjust < 0) shoulder.addScaledVector(to, adjust);
  const perp = new V(0, to.z, -to.y);
  if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1);
  perp.normalize();
  const along = (upper * upper - lower * lower + range * range) / (2 * range);
  const height = Math.sqrt(max(0.000001, upper * upper - along * along));
  if (hindHare) {
    perp.x = side * max(0, smooth(-0.222, 0.178, reach)) * 0.575;
    perp.addScaledVector(to, -to.dot(perp)).normalize();
  }
  const knee = shoulder
    .clone()
    .addScaledVector(to, along)
    .addScaledVector(perp, front ? -height : height);
  const targets = [shoulder, knee, wrist, hook, point];
  for (let i = 0; i < 5; i++) {
    const p = targets[i];
    const orient =
      i === 4
        ? rotate(roll, step.yaw ?? 0)
        : new Q().setFromUnitVectors(
            l.leg[i + 1].clone().sub(l.leg[i]).normalize(),
            targets[i + 1].clone().sub(p).normalize(),
          );
    frame.place(keys[i], p, orient);
  }
}

// Carry the direction of the coat over the top of the shoulder, including
// the portion exposed only when reaching forward.
function soften(g, l, from, body, b) {
  const {
    front,
    leg: [a, e],
    keys,
  } = l;
  const radius = b.shape[0];
  const k = 0.002;
  for (let i = from; i < g.p.length; i++) {
    const { x, y, z } = g.p[i],
      t = smooth(e.y - 0.037, a.y + 0.021, y);
    if (t <= 0) continue;
    const d = body(x, y, z);
    const blend = smooth(0.68 * radius, -0.04 * radius, d) * t;
    if (blend < 0.004) continue;
    const gradient = new V(
      body(x + k, y, z) - body(x - k, y, z),
      body(x, y + k, z) - body(x, y - k, z),
      body(x, y, z + k) - body(x, y, z - k),
    ).normalize();
    const n = g.stitched.get(i);
    n.lerp(gradient, blend * (front ? 0.865 : 0.721)).normalize();
    if (g.skin[i][keys[0]] && (!b.hare || front)) {
      const high = smooth(e.y, a.y + radius * 0.433, y);
      const lock = smooth(0.279 * radius, -0.732 * radius, d);
      g.skin[i] = weights(g.skin[i], 'Body', high * lock * 0.317);
    }
  }
}

// Turn in place without rotating a planted pad across the ground.
export function swivel(b, l, u, turn) {
  const start = (l.front ? 0.246 : 0) + (l.side > 0 ? 0.5 : 0);
  const a = loop(u - start + 0.5) - 0.5,
    span = 0.593;
  const f = abs(a) < span / 2 ? 0 : (loop(a) - span * 0.5) / (1 - span);
  const v = 1 - f;
  const t = f ? span * (0.5 - smooth(0, 1, f)) + (1 - span) * (f * v ** 4 - v * f ** 4) : a;
  const yaw = -turn * t * b.extras.turnArc,
    foot = l.leg.at(-1);
  const arch = sin(Math.PI * f) ** 1.7;
  return {
    yaw,
    lateral: foot.x * (cos(yaw) - 1) + foot.z * sin(yaw),
    reach: foot.z * (cos(yaw) - 1) - foot.x * sin(yaw),
    roll: 0,
    lift: (b.mouse ? 0.057 : b.hare ? 0.061 : 0.087) * arch,
    flex: 0.219 * arch,
  };
}
