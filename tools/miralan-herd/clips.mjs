import { suspension } from './bell.mjs';
import { Quaternion as Q, Euler } from 'three';
import { V, tau, axisX, cos, sin, abs, hypot, sat, smooth, mix, min, max, sides } from './carve.mjs';
const rot = (x = 0, y = 0, z = 0) => new Q().setFromEuler(new Euler(x, y, z, 'YXZ'));
const inv = (q) => q.clone().invert();
const pitch = (a, b) => Math.atan2(a.z - b.z, a.y - b.y);
const sq = (x) => x * x;
const loop = (t) => t - Math.floor(t);
const pulse = (u, at, width) => smooth(width, 0, abs(loop(u - at + 0.5) - 0.5));
const dip = (u, a, b, c, d) => smooth(a, b, u) * smooth(d, c, u);

// Contact travels at constant speed opposite to the ground. On release,
// the pastern trails, curls up and extends again before taking weight.
function footfall(l, b, time, run) {
  const { front, side } = l;
  const shift = run
    ? (front ? 0.327 : 0.706) + (side === 1 ? 0.107 : 0)
    : (front ? 0.229 : 0) + (side === 1 ? 0.5 : 0);
  const distance = b.stride[run ? 1 : 0],
    hold = run ? (b.fox ? 0.188 : 0.263) : 0.588;
  const phase = loop(time - shift + 0.5) - 0.5;
  if (abs(phase) <= hold * 0.5) return { reach: -distance * phase, lift: 0, roll: 0, flex: 0 };
  const u = (loop(phase) - hold * 0.5) / (1 - hold),
    v = 1 - u;
  const lag = run ? (front ? 1.132 : -1.157) : front ? 0.256 : -0.562;
  const flight = u * u * (3 - 2 * u) - lag * sq(u * v);
  const inward = front ? smooth(0.652, 0.365, u) : smooth(0.343, 0.644, u);
  // A distinct extended phase on either side of the collected phase.
  const lengthen = run ? mix(b.fox ? 0.215 : b.cow ? 0.112 : 0.146, 0.058, inward) : 0;
  const reach =
    distance *
    (hold * (flight - 0.5) -
      (1 - hold) * (u * v ** 4 - v * u ** 4) -
      lengthen * sin(tau * u) * smooth(0, 0.25, min(u, v)));
  const arch = max(0, sin(Math.PI * u)),
    early = sin(tau * u);
  const h = run ? (front ? 0.332 : 0.261) : front ? 0.113 : 0.093;
  const lift =
    h * arch ** 1.68 * (1 + 0.197 * early) +
    (run ? (1 - inward) * (b.fox ? 0.268 : 0.124) * early ** 2 * smooth(0, 0.24, min(u, v)) : 0);
  const roll = (run ? 0.967 : 0.529) * arch ** 1.63 * (1 - 1.307 * smooth(0.286, 0.766, u));
  const flex = arch ** 1.796 * (1 + 0.332 * early);
  return { reach, lift, roll, flex };
}

export function placeLeg(frame, b, l, root, q, step, run, turn = 0) {
  const {
    side,
    front,
    leg: [a, e, c, d, f],
    keys,
  } = l;
  const { reach, lift, roll, flex } = step;
  const upper = e.distanceTo(a),
    lower = c.distanceTo(e),
    cannon = d.distanceTo(c);
  const toeRise = f.y * (cos(roll) - 1) + 0.112 * abs(sin(roll));
  const tip = f.clone().add(new V(0, lift + toeRise, reach));
  if (run) tip.x += side * (front ? -0.072 : 0.096);
  const twist = (turn * reach) / b.stride[0];
  if (turn) {
    const pivot = b.fox ? -0.28 : b.cow ? -0.088 : b.ass ? -0.119 : -0.208;
    // During support the toe swings around the same centre as the
    // actor's collision body. A planted hoof retains its world heading.
    tip.x = f.x * cos(twist) + (f.z - pivot) * sin(twist);
    tip.z = pivot + (f.z - pivot) * cos(twist) - f.x * sin(twist);
    tip.y -= 0.412 * lift;
  }
  const stride = turn ? tip.z - f.z : reach;
  const bend = 0.706 * roll - 0.119 * flex;
  const fetlock = tip.clone().add(d.clone().sub(f).applyAxisAngle(axisX, bend));
  const collect = front
    ? (run ? 0.823 : 0.317) * flex * smooth(0.54, 0.107, reach)
    : -(run ? 0.73 : 0.373) * flex * smooth(-0.494, -0.02, reach);
  const trail = !front ? smooth(-0.032, -0.377, reach) * (0.291 + 0.337 * flex) : 0;
  const shin = pitch(c, d) - stride * (front ? 1.102 : 0.81) + (turn ? 0.294 : 1) * (collect + trail);
  const wrist = fetlock.clone().add(new V(0, cannon * cos(shin), cannon * sin(shin)));
  const hip = a.clone().sub(b.pose.get('Body')).applyQuaternion(q).add(root);
  hip.z += stride * (front ? 0.247 : 0.115);
  // The scapula glides as the limb extends. A small compliant reserve
  // keeps the knee on one side of full extension, even at a canter.
  const allow = upper + lower - (front ? 0.011 : 0.019),
    dx = wrist.x - hip.x,
    dz = wrist.z - hip.z;
  const limit = Math.sqrt(max(0.009, allow * allow - dz * dz - dx * dx));
  const drop = hip.y - wrist.y,
    contact = max(0, 0.032 - abs(limit - drop));
  hip.y = wrist.y + min(drop, limit) - sq(contact) / 0.128;
  const vertical = hypot(hip.y - wrist.y, dx);
  const deflect =
    (front ? -1 : 1) *
    Math.acos(min(1, max(-1, (sq(vertical) + sq(dz) - sq(upper) - sq(lower)) / (2 * upper * lower))));
  const angle = -Math.atan2(dz, vertical) - Math.atan2(lower * sin(deflect), upper + lower * cos(deflect));
  const tilt = rot(0, 0, Math.atan2(dx, hip.y - wrist.y));
  const shoulder = tilt.clone().multiply(rot(angle - pitch(a, e)));
  const forearm = tilt.clone().multiply(rot(angle + deflect - pitch(e, c)));
  const rotations = [shoulder, forearm, rot(shin - pitch(c, d)), rot(bend), rot(roll, twist)];
  frame[keys[0]].translation = hip.sub(root).applyQuaternion(inv(q)).toArray();
  for (let i = 0; i < keys.length; i++)
    frame[keys[i]].rotation = inv(i ? rotations[i - 1] : q)
      .multiply(rotations[i])
      .toArray();
}

function pose(b, name, u) {
  const startle =
    name.endsWith('_Left') && name.startsWith('Idle_')
      ? -1
      : name.endsWith('_Right') && name.startsWith('Idle_')
        ? 1
        : 0;
  const watch = name === 'Idle_2',
    low = /headlow/i.test(name);
  const fall = name === 'Death' ? smooth(0.137, 0.764, u) : 0;
  const recoil = startle * dip(u, 0, 0.204, 0.296, 0.958);
  const strike = name === 'Attack' || name === 'Attack_Headbutt';
  const headbutt = strike ? dip(u, 0.086, 0.296, 0.573, 0.894) : 0;
  const butt = strike ? dip(u, 0.356, 0.488, 0.533, 0.907) : 0;
  const hoof = name === 'Attack_Kick' ? dip(u, 0.148, 0.427, 0.536, 0.855) : 0;
  const kick = name === 'Attack_Kick' ? dip(u, 0.288, 0.439, 0.486, 0.704) : 0;
  const leap = /jump/i.test(name);
  const flight = leap ? sat((u - 0.189) / 0.563) : 0;
  const jump = leap ? 1 - sq(2 * flight - 1) : 0;
  const gather = leap ? 0.078 * pulse(u, 0.151, 0.139) + 0.094 * pulse(u, 0.788, 0.151) : 0;
  const turn = name === 'Turn_Left' ? -0.694 : name === 'Turn_Right' ? 0.694 : 0;
  const run = name === 'Gallop',
    walk = !!turn || name === 'Walk',
    eating = name === 'Eating',
    moving = run || walk;
  const { cow, horse, ass, fox } = b;
  const frame = Object.fromEntries(b.joints.map((j) => [j.name, {}]));
  const beat = tau * u,
    breath = sin(beat),
    nod = sin(beat * 2 - 0.63);
  const chew = eating ? dip(u, 0.081, 0.222, 0.761, 0.951) : 0;
  const load = run ? cos(beat - 0.369) : 0;
  const side = walk ? sin(beat + 0.212) : 0;
  const rise = run ? 0.072 * load - 0.012 : walk ? 0.016 * cos(beat * 2) - 0.017 : 0.005 * breath;
  const lean = run ? 0.124 * sin(beat - 0.524) : walk ? 0.016 * nod : 0.006 * sin(beat * 2);
  const root = new V(
    0.016 * side + 0.056 * recoil,
    1 + rise - 0.031 * chew - 0.126 * fall - 0.059 * headbutt + 0.039 * butt - gather,
    -0.116 * headbutt + 0.238 * butt - 0.051 * abs(recoil),
  );
  const q = rot(
    lean + 0.037 * headbutt - 0.029 * butt + 0.206 * hoof - 0.201 * jump * (1 - 2 * flight),
    0,
    0.011 * side - 0.052 * recoil,
  );
  frame.Body = { translation: root.toArray(), rotation: q.toArray() };
  for (const l of b.legs) {
    const step = moving ? footfall(l, b, u, run) : { reach: 0, lift: 0, roll: 0, flex: 0 };
    if (jump) {
      const fold = jump * (l.front ? 1 : 0.845);
      step.flex = 0.74 * fold;
      step.lift = 0.248 * fold;
      step.reach = (name === 'Gallop_Jump' ? 0.351 : 0.18) * (l.front ? 1 : -1) * fold;
      step.roll = (l.front ? 0.873 : 0.51) * fold;
    }
    if (hoof && !l.front) {
      step.lift = 0.244 * hoof + 0.267 * kick;
      step.reach = 0.18 * hoof - 0.842 * kick;
      step.roll = 0.891 * kick;
      step.flex = 0.931 * hoof - 0.61 * kick;
    }
    if (fall) {
      step.flex = 0.374 * fall;
      step.reach = (l.front ? -0.037 : 0.127) * fall;
      step.lift = (l.side > 0 ? 0.228 : 0.076) * fall;
      step.roll = 0.585 * fall;
    }
    placeLeg(frame, b, l, root, q, step, run, turn);
  }

  const down = cow ? 0.649 : fox ? 1.487 : ass ? 1.009 : 1.325;
  const pitchHead = cow ? 0.461 : fox ? 0.933 : ass ? 0.343 : 0.592;
  const rock = run ? 0.213 - 0.093 * load : walk ? 0.039 * nod : 0.033 * breath;
  const look = moving ? 0.031 * sin(beat) : 0.188 * sin(beat) + 0.057 * sin(beat * 2);
  const drawing = sin(beat * 11 + 0.346 * sin(beat * 3));
  const dipNeck =
    chew * (down + 0.017 * drawing) +
    rock +
    (low ? 0.457 * down : 0) +
    0.439 * headbutt -
    0.183 * butt +
    0.18 * fall -
    0.228 * abs(recoil) +
    0.191 * hoof -
    0.061 * jump -
    (watch ? 0.095 : 0);
  const yaw = look * (1 - 0.771 * chew) + 0.34 * turn - 0.489 * recoil + (watch ? 0.434 * sin(beat) : 0);
  const set = (k, x, y = 0, z = 0) => (frame[k].rotation = rot(x, y, z).toArray());
  set('Neck1', 0.686 * dipNeck, 0.313 * yaw);
  set('Neck2', 0.238 * dipNeck, 0.253 * yaw);
  set('Neck3', 0.076 * dipNeck, 0.156 * yaw);
  set(
    'Head',
    chew * (pitchHead - down) -
      0.617 * rock -
      0.521 * lean -
      0.014 * breath +
      0.091 * headbutt -
      0.229 * butt +
      0.083 * hoof,
    0.601 * yaw,
    0.048 * sin(beat * 2),
  );
  set('Jaw', (0.029 + 0.024 * drawing) * chew + (fox ? 0.133 : 0) * butt, chew * 0.01 * cos(beat * 11));
  // Four beats never force a blink. A stationary animal looks around,
  // flicks the nearer ear and may blink twice at the turn.
  const shut = moving ? 0 : max(pulse(u, 0.339, 0.024), eating ? 0.946 * pulse(u, 0.85, 0.016) : 0);
  frame.Lids.scale = [1, 1 - 0.987 * max(shut, fall, abs(recoil)), 1];
  for (const s of sides) {
    const flick = moving ? 0 : pulse(u, s < 0 ? 0.573 : 0.716, 0.076);
    const earMotion = moving ? (run ? 0.155 : 0.09) * nod : 0.064 * sin(beat * 2 + s * 0.147);
    set(
      'Ear' + s,
      -0.312 * flick + earMotion - 0.16 * chew,
      s * (flick * 0.574 - 0.266 * yaw - 0.04 * chew),
      s * (0.062 * sin(beat * 2) - 0.179 * flick),
    );
  }
  for (let i = 0; i < b.tail.length; i++) {
    const swish = moving ? 0 : pulse(u, 0.583 + 0.012 * i, 0.183) - 0.67 * pulse(u, 0.735 + 0.015 * i, 0.103);
    const curl = (run ? 0.151 : walk ? 0.079 : 0.041) * sin(beat - i * 0.459);
    const wave = (moving ? 0.152 : 0.157) * sin(beat - 0.493 * i + 0.24) + swish * (fox ? 0.151 : 0.508);
    const drape = run
      ? fox
        ? 0.31
        : horse
          ? 0.756
          : 0.578
      : walk
        ? 0.077
        : 0.874 * hoof + 0.31 * jump + 0.238 * fall + (leap ? 1.461 * gather : 0);
    const sway = fox ? 0.817 : horse ? 0.523 : 0.638;
    set(
      'Tail' + i,
      (i ? -0.061 : 1) * drape + (i ? 0.233 : 0.673) * curl,
      (fox ? 0.941 : 0.432) * wave * (i ? 0.258 : 0.787),
      sway * wave * (i ? 0.314 : 0.858),
    );
  }
  suspension(b, frame, u, run ? 1.32 : walk ? 0.85 : 0, chew + headbutt);
  if (jump) frame.Body.translation[1] += jump * (fox ? 0.835 : 0.527);
  if (fall)
    frame.Body.rotation = rot(0, 0, -fall * Math.PI * 0.5)
      .multiply(q)
      .toArray();
  return frame;
}

// Thin constant channels and redundant samples, bounding interpolation
// error in object space (including the dense planted portion of a stride).
function decimate(keys, epsilon) {
  const keep = new Set([0, keys.length - 1]);
  function check(a, b) {
    let error = epsilon,
      index = -1;
    for (let k = a + 1; k < b; k++) {
      const f = (k - a) / (b - a);
      const delta = keys[k][1].reduce((e, v, i) => max(e, abs(v - mix(keys[a][1][i], keys[b][1][i], f))), 0);
      if (delta > error) {
        error = delta;
        index = k;
      }
    }
    if (index >= 0) {
      keep.add(index);
      check(a, index);
      check(index, b);
    }
  }
  check(0, keys.length - 1);
  return keys.filter((_, i) => keep.has(i));
}
export function motion(b, coat) {
  const clips = [];
  const gestures = [
    ['Idle', 4.271, 144],
    ['Walk', 1.26, 72],
    ['Gallop', b.fox ? 0.357 : 0.581, 68],
    ['Eating', 6.082, 184],
    ['Turn_Left', 0.705, 48],
    ['Turn_Right', 0.705, 48],
    ['Idle_2', 4.71, 97],
    [b.fox ? 'Idle_2_HeadLow' : 'Idle_Headlow', 3.92, 79],
    ['Idle_HitReact_Left', 0.673, 31],
    ['Idle_HitReact_Right', 0.673, 31],
    ['Gallop_Jump', 1.164, 63],
    [b.fox ? 'Jump_ToIdle' : 'Jump_toIdle', 1.246, 61],
    [b.fox ? 'Attack' : 'Attack_Headbutt', 0.992, 47],
    ['Death', 1.572, 86],
  ];
  if (!b.fox) gestures.push(['Attack_Kick', 1.154, 47]);
  for (const [name, duration, f] of gestures) {
    const poses = Array.from({ length: f + 1 }, (_, i) => pose(b, name, i / f));
    if (name === 'Death') settle(b, coat, poses);
    const tracks = [];
    for (const [joint, data] of Object.entries(poses[0]))
      for (const path of Object.keys(data)) {
        const keys = poses.map((p, i) => [(duration * i) / f, p[joint][path]]);
        const lock =
          (path === 'translation' ||
            /Arm|Elbow|Carpus|Stifle|Foot|Fetlock|Pastern|Thigh|Hand|Hock|Body/.test(joint)) &&
          (name === 'Walk' || name.startsWith('Turn_') || name === 'Gallop');
        tracks.push({
          joint,
          path,
          keys: decimate(keys, lock ? 0.000056 : path === 'scale' ? 0.001 : 0.00036),
        });
      }
    clips.push({ name, tracks });
  }
  return clips;
}

// During the side fall the supporting points move from toes to elbow,
// shoulder and hip. Find that support from the actual deformed skin.
function settle(b, coat, poses) {
  const skin = coat.skin.map((v) =>
    typeof v === 'string' ? [[v, 1]] : Object.entries(v).filter(([, w]) => w > 0.0001),
  );
  const q = new Q(),
    local = new V();
  for (const frame of poses) {
    const rows = {},
      world = {};
    for (const { name, p, parent } of b.joints) {
      const track = frame[name],
        base = parent ? world[parent] : null;
      q.fromArray(track.rotation ?? [0, 0, 0, 1]);
      if (track.translation) local.fromArray(track.translation);
      else local.copy(p).sub(b.pose.get(parent));
      if (base) {
        local.applyQuaternion(base.q).add(base.p);
        q.premultiply(base.q);
      }
      world[name] = { p: local.clone(), q: q.clone() };
      const dx = 2 * (q.x * q.y + q.w * q.z),
        dy = 1 - 2 * (q.x * q.x + q.z * q.z),
        dz = 2 * (q.y * q.z - q.w * q.x);
      rows[name] = [dx, dy, dz, local.y - dx * p.x - dy * p.y - dz * p.z];
    }
    let low = Infinity;
    for (let i = 0; i < coat.p.length; i++) {
      const p = coat.p[i];
      let y = 0;
      for (const [id, w] of skin[i]) {
        const r = rows[id];
        y += w * (r[0] * p.x + r[1] * p.y + r[2] * p.z + r[3]);
      }
      low = min(low, y);
    }
    frame.Body.translation[1] += 0.001 - low;
  }
}
