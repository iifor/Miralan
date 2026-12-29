import * as THREE from 'three';
import { RigBuilder, type Part } from '../figures/figure';

export interface Rig {
  readonly root: THREE.Object3D;
  readonly hips: THREE.Object3D;
  /** The ink body; stretched and squashed as a whole. */
  readonly body: THREE.Object3D;
  /** Rides on top of the body without being squashed (eyes, arms, neck). */
  readonly top: THREE.Object3D;
  readonly legL: THREE.Object3D;
  readonly legR: THREE.Object3D;
  readonly shinL: THREE.Object3D;
  readonly shinR: THREE.Object3D;
  readonly footL: THREE.Object3D;
  readonly footR: THREE.Object3D;
  /** A luminous marking that swells during the wind-up. */
  readonly glow: THREE.Object3D;
  readonly eyes: readonly THREE.Object3D[];
  readonly drips: readonly THREE.Object3D[];
  readonly hipsY: number;
  /** How high `top` sits above the hips at rest. */
  readonly topY: number;
  readonly parts: Part[];
  readonly kind: Brute | Spitter;
  /** Scale from the drawing to the enemy's collision height. */
  fit: number;
}

interface Brute {
  readonly giant: boolean;
  readonly brush?: THREE.Object3D;
  readonly tailTip?: THREE.Object3D;
  readonly paws?: readonly THREE.Object3D[];
  readonly type: 'brute';
  readonly tail?: THREE.Object3D;
  readonly armL: THREE.Object3D;
  readonly armR: THREE.Object3D;
  readonly foreL: THREE.Object3D;
  readonly foreR: THREE.Object3D;
}

interface Spitter {
  readonly type: 'spitter';
  readonly neck: THREE.Object3D;
  readonly head: THREE.Object3D;
  readonly jaw: THREE.Object3D;
  readonly wings: readonly THREE.Object3D[];
  readonly crest: THREE.Object3D;
  readonly tail: THREE.Object3D;
}

/** Neck angle at rest: leaning forward and up. Rotating a hanging limb by this about x points it
 * up (cos < 0) and forward (sin > 0 sends it to -z). */
export const NECK = 2.55;

const sides = [-1, 1] as const;

function paw(b: RigBuilder, foot: THREE.Object3D, r: number, bird = false) {
  b.blob(foot, 0, r * 0.34, -r * 0.36, r, r * 0.67, r * 1.19, 'ink');
  for (const toe of [-1, 0, 1]) {
    const x = toe * r * 0.61,
      z = r * (Math.abs(toe) * 0.23 - 1.27);
    if (bird) {
      b.stroke(
        foot,
        [x * 0.36, r * 0.34, 0],
        [x * 2, -r * 0.12, z * 1.91],
        r * 0.38,
        r * 0.32,
        'horn',
        'y',
        r * -0.13,
      );
    } else {
      b.blob(foot, x, r * 0.26, z, r * 0.52, r * 0.55, r * 0.71, 'ink');
      b.stroke(
        foot,
        [x, r * 0.46, z],
        [x * 1.3, -r * 0.16, z - r * 0.98],
        r * 0.23,
        r * 0.24,
        'horn',
        'y',
        r * 0.12,
      );
    }
  }
}

function legs(
  b: RigBuilder,
  hips: THREE.Object3D,
  apart: number,
  thigh: number,
  shin: number,
  r: number,
  bird = false,
) {
  const leg = (sx: number) => {
    const t = b.joint(hips, sx * apart, 0, 0);
    const s = b.joint(t, 0, -thigh, 0);
    b.stroke(t, [0, r, 0], [0, -thigh - r, 0], r * 1.24, r * 1.36, 'ink');
    b.blob(s, 0, -shin * 0.42, 0, r * 0.68, shin * 0.78, r * 0.79, 'ink');
    b.blob(s, 0, -shin * 0.44, 0, r * 0.79, r * 0.2, r * 0.91, 'gold');
    const foot = b.joint(s, 0, -shin, 0);
    paw(b, foot, r, bird);
    return [t, s, foot] as const;
  };
  const [legL, shinL, footL] = leg(-1);
  const [legR, shinR, footR] = leg(1);
  return { legL, shinL, footL, legR, shinR, footR };
}

/** Drops of ink hanging under the body; they fall and grow back. */
function drips(b: RigBuilder, body: THREE.Object3D, spots: readonly [number, number, number][]) {
  return spots.map(([x, y, z]) => {
    const j = b.joint(body, x, y, z);
    b.blob(j, 0, 0, 0, 0.045, 0.07, 0.045, 'ink');
    j.userData.base = y;
    return j;
  });
}

// The orbit has a raised rim, a painted lower lid and a recessed pupil.
// Closing the eye keeps both ends fixed and retracts it into the dark socket.
function orbit(
  b: RigBuilder,
  head: THREE.Object3D,
  s: number,
  x: number,
  y: number,
  z: number,
  turn: number,
  slant: number,
  width: number,
  height: number,
) {
  const socket = b.joint(head, s * x, y, z);
  socket.rotation.set(0, -s * turn, s * slant, 'YXZ');
  b.blob(socket, 0, 0, 0, width * 1.24, height * 1.35, width * 0.35, 'kohl');
  b.stroke(
    socket,
    [-s * width * 0.75, height * 0.53, -width * 0.21],
    [s * width * 1.69, height * 1.49, width * 0.19],
    height * 0.28,
    width * 0.19,
    'kohl',
    'y',
    height * 0.28,
  );
  const eye = b.joint(socket, 0, -height * 0.03, -width * 0.21);
  b.blob(eye, 0, 0, 0, width, height, width * 0.27, 'eye');
  return eye;
}

function heart(b: RigBuilder, parent: THREE.Object3D, y: number, z: number, scale: number) {
  const gem = b.joint(parent, 0, y, z);
  gem.scale.setScalar(scale);
  b.stroke(gem, [0, 0.162, 0.048], [0, -0.202, 0.029], 0.129, 0.078, 'kohl');
  b.stroke(gem, [0, 0.146, 0.018], [0, -0.19, 0.004], 0.109, 0.067, 'gold');
  b.stroke(gem, [0, 0.127, -0.009], [0, -0.144, -0.031], 0.09, 0.057, 'jewel');
  b.stroke(gem, [0, 0.047, -0.061], [0, -0.1, -0.075], 0.036, 0.019, 'spark');
  b.blob(gem, 0.037, 0.068, -0.062, 0.014, 0.019, 0.009, 'spark');
  return gem;
}

function forelimb(b: RigBuilder, root: THREE.Object3D, side: number, giant: boolean) {
  const arm = b.joint(root, side * (giant ? 0.418 : 0.312), giant ? -0.14 : -0.085, 0);
  const fore = b.joint(arm, 0, -0.334, 0);
  const r = giant ? 0.183 : 0.132;
  b.stroke(arm, [0, 0.13, 0], [0, -0.496, 0], r, r, 'ink');
  b.stroke(fore, [0, -0.458, 0], [0, 0.16, 0], r * 1.09, r * 1.12, 'ink');
  b.blob(fore, 0, -0.14, 0, r * 1.11, 0.068, r * 1.13, 'slate');
  b.blob(fore, 0, -0.17, 0, r * 1.13, 0.03, r * 1.14, 'gold');
  b.blob(fore, 0, -0.365, 0, r * 1.09, 0.181, r * 1.04, 'ink');
  for (const i of [-1, 0, 1]) {
    b.stroke(
      fore,
      [i * r * 0.48, -0.304, -0.068],
      [i * r * 0.81, -0.611 + 0.04 * Math.abs(i), -0.091],
      0.062,
      0.092,
      'horn',
      'z',
      -0.081,
    );
  }
  if (giant) {
    b.blob(arm, 0, 0, 0, 0.244, 0.212, 0.222, 'kohl');
    for (let i = 0; i < 3; i++) {
      b.stroke(
        arm,
        [0, -0.077 - i * 0.093, -0.055],
        [side * (0.373 - 0.036 * i), 0.211 - 0.178 * i, 0.116],
        0.133,
        0.14,
        'fur',
        'y',
        -0.045,
      );
    }
    b.stroke(arm, [0, -0.143, -0.175], [side * 0.298, 0.071, -0.076], 0.047, 0.046, 'gold', 'y', -0.048);
    b.blob(fore, side * 0.12, -0.246, -0.119, 0.071, 0.084, 0.062, 'gold');
    b.blob(fore, side * 0.146, -0.245, -0.155, 0.046, 0.061, 0.042, 'b');
  }
  return [arm, fore] as const;
}

// The crest, brow and chest ornament share a teardrop silhouette. Keep
// everything behind the shoulders in the posed hierarchy when the arms rise.
export function buildBrute(key: string): Rig {
  if (key === 'weasel') return buildWeasel();
  const b = new RigBuilder(),
    root = new THREE.Object3D();
  const giant = key === 'giant',
    hipsY = giant ? 0.292 : 0.205,
    topY = giant ? 0.733 : 0.604;
  const hips = b.joint(root, 0, hipsY, 0);
  const feet = giant ? legs(b, hips, 0.244, 0.138, 0.117, 0.125) : legs(b, hips, 0.163, 0.095, 0.081, 0.093);
  const body = b.joint(hips, 0, 0, 0);
  const top = b.joint(hips, 0, topY, 0);
  const brush = b.joint(top, 0, 0.216, 0.032);
  const width = giant ? 0.485 : 0.387,
    depth = giant ? 0.401 : 0.353;
  b.blob(body, 0, giant ? 0.34 : 0.277, 0, width, giant ? 0.426 : 0.359, depth, 'ink');
  b.blob(top, 0, 0, -0.033, giant ? 0.417 : 0.431, giant ? 0.334 : 0.376, 0.383, 'ink');
  // A flowing ruff separates the jaw from the soft underside.
  for (const s of sides) {
    b.stroke(body, [s * 0.31, 0.47, 0.045], [s * 0.088, 0.16, -depth], 0.138, 0.101, 'fur', 'z', -0.085);
    b.stroke(body, [s * 0.285, 0.399, -0.157], [s * 0.092, 0.233, -depth], 0.024, 0.027, 'gold', 'z', -0.039);
    b.stroke(
      body,
      [s * 0.053, 0.172, -depth + 0.017],
      [s * width, 0.221, 0.08],
      0.048,
      0.056,
      'fur',
      'x',
      s * 0.105,
    );
    b.stroke(
      body,
      [s * 0.28, 0.399, 0.104],
      [s * 0.016, 0.154, depth + 0.063],
      0.125,
      0.102,
      'fur',
      'z',
      0.122,
    );
    b.stroke(
      top,
      [s * 0.221, -0.058, -0.129],
      [s * 0.533, 0.006, 0.268],
      0.159,
      0.113,
      'fur',
      'x',
      s * 0.066,
    );
    b.stroke(top, [s * 0.274, -0.08, -0.145], [s * 0.511, -0.135, 0.173], 0.084, 0.081, 'plume', 'y', -0.055);
    b.stroke(
      top,
      [s * 0.224, -0.112, -0.24],
      [s * 0.467, -0.057, 0.028],
      0.033,
      0.034,
      'plume',
      'x',
      s * 0.045,
    );
    // A second row of ruff feathers overlaps the shoulder blades. The
    // two gilded edges meet behind the collar when viewed from the rear.
    b.stroke(top, [s * 0.328, -0.071, 0.1], [s * 0.065, -0.199, 0.426], 0.11, 0.079, 'fur', 'z', 0.098);
    b.stroke(top, [s * 0.286, -0.028, 0.151], [s * 0.008, -0.134, 0.39], 0.086, 0.073, 'plume', 'z', 0.09);
    b.stroke(top, [s * 0.33, -0.074, 0.169], [s * 0.015, -0.102, 0.405], 0.022, 0.024, 'gold', 'z', 0.09);
    if (giant) {
      // Upturned swept horns, like the ridge of a cast bronze mask.
      b.stroke(
        top,
        [s * 0.238, 0.129, 0.048],
        [s * 0.473, 0.607, 0.076],
        0.162,
        0.148,
        'horn',
        'x',
        s * 0.176,
      );
      b.stroke(
        top,
        [s * 0.322, 0.116, -0.028],
        [s * 0.559, 0.377, -0.027],
        0.043,
        0.043,
        'gold',
        'x',
        s * 0.054,
      );
      b.stroke(top, [s * 0.14, 0.166, -0.224], [s * 0.466, 0.224, -0.017], 0.097, 0.093, 'ink', 'y', 0.043);
      b.stroke(
        top,
        [s * 0.261, -0.133, -0.241],
        [s * 0.38, 0.099, -0.376],
        0.069,
        0.076,
        'light',
        'x',
        s * 0.06,
      );
      b.stroke(top, [s * 0.076, -0.202, -0.209], [s * 0.221, -0.381, -0.084], 0.122, 0.087, 'fur');
      b.stroke(
        top,
        [s * 0.024, -0.011, -0.381],
        [s * 0.431, 0.217, -0.122],
        0.086,
        0.092,
        'kohl',
        'z',
        -0.062,
      );
      b.stroke(top, [s * 0.042, 0.039, -0.465], [s * 0.42, 0.228, -0.174], 0.032, 0.031, 'gold', 'z', -0.092);
    } else {
      b.stroke(top, [s * 0.224, 0.13, 0.016], [s * 0.411, 0.427, 0.093], 0.147, 0.123, 'ink', 'x', s * 0.043);
      b.stroke(
        top,
        [s * 0.311, 0.227, -0.063],
        [s * 0.405, 0.394, 0.037],
        0.073,
        0.053,
        'plume',
        'x',
        s * 0.015,
      );
      b.stroke(top, [s * 0.069, 0.071, -0.405], [s * 0.344, 0.218, -0.19], 0.025, 0.026, 'gold', 'z', -0.039);
    }
  }
  if (giant) {
    b.blob(top, 0, -0.156, -0.32, 0.248, 0.151, 0.168, 'ink');
    b.blob(top, 0, -0.111, -0.438, 0.159, 0.085, 0.084, 'kohl');
    for (const s of sides) {
      b.blob(top, s * 0.077, -0.115, -0.512, 0.033, 0.023, 0.01, 'gold');
      b.stroke(top, [0, -0.188, -0.47], [s * 0.18, -0.164, -0.42], 0.02, 0.025, 'kohl', 'y', -0.013);
      b.stroke(brush, [0, 0.017, 0.022], [s * 0.27, 0.19, 0.266], 0.095, 0.104, 'fur', 'y', 0.051);
    }
    b.stroke(top, [0, -0.202, -0.281], [0, -0.47, -0.24], 0.105, 0.099, 'fur');
    b.stroke(top, [0, -0.016, -0.406], [0, 0.312, -0.152], 0.083, 0.061, 'gold', 'z', -0.045);
    b.stroke(top, [0, 0.076, -0.43], [0, 0.277, -0.233], 0.048, 0.031, 'jewel', 'z', -0.025);
  } else {
    b.stroke(brush, [0, 0.006, 0], [0, 0.348, 0.204], 0.133, 0.151, 'fur', 'x', 0.064);
    b.stroke(brush, [0.032, 0.062, -0.11], [0.008, 0.307, 0.109], 0.073, 0.063, 'plume', 'x', 0.048);
    b.blob(brush, -0.022, 0.398, 0.244, 0.041, 0.052, 0.04, 'b');
    b.blob(top, 0, -0.092, -0.395, 0.049, 0.031, 0.028, 'kohl');
    for (const s of sides) {
      b.stroke(top, [0, -0.119, -0.387], [s * 0.064, -0.114, -0.367], 0.014, 0.016, 'kohl', 'y', -0.019);
      b.blob(top, s * 0.224, -0.094, -0.332, 0.016, 0.013, 0.013, 'gold');
      b.blob(top, s * 0.268, -0.079, -0.311, 0.012, 0.013, 0.012, 'b');
    }
    b.stroke(top, [0, 0.112, -0.402], [0, 0.282, -0.245], 0.042, 0.046, 'plume', 'z', -0.017);
  }
  const eyes = sides.map((s) =>
    giant
      ? orbit(b, top, s, 0.167, -0.034, -0.383, 0.45, 0.34, 0.096, 0.045)
      : orbit(b, top, s, 0.158, -0.006, -0.386, 0.36, 0.13, 0.099, 0.079),
  );
  b.stroke(top, [0, -0.071, 0.278], [0, -0.416, 0.459], 0.097, 0.119, 'fur', 'z', 0.071);
  b.stroke(top, [0, -0.041, 0.323], [0, -0.272, 0.47], 0.067, 0.064, 'gold', 'z', 0.077);
  b.stroke(top, [0, -0.037, 0.371], [0, -0.221, 0.502], 0.051, 0.041, 'b', 'z', 0.077);
  const glow = heart(b, body, giant ? 0.29 : 0.209, -depth, giant ? 1 : 0.68);
  const [armL, foreL] = forelimb(b, top, -1, giant);
  const [armR, foreR] = forelimb(b, top, 1, giant);
  const d = drips(b, body, [
    [-0.205, 0.018, -0.157],
    [0.204, 0.009, 0.099],
    [0.062, 0.007, -0.194],
  ]);
  return {
    root,
    hips,
    body,
    top,
    ...feet,
    glow,
    eyes,
    drips: d,
    hipsY,
    topY,
    parts: b.parts,
    kind: { type: 'brute', giant, brush, armL, armR, foreL, foreR },
    fit: 1,
  };
}

// Unlike the two upright spirits this hunter has two shoulder pivots,
// a low ribcage and a second bend in the tail behind the sacrum.
function buildWeasel(): Rig {
  const b = new RigBuilder(),
    root = new THREE.Object3D();
  const hipsY = 0.295,
    topY = 0.283;
  const hips = b.joint(root, 0, hipsY, 0.281);
  const feet = legs(b, hips, 0.132, 0.15, 0.124, 0.07);
  const body = b.joint(hips, 0, 0, 0);
  b.blob(body, 0, 0.035, -0.29, 0.216, 0.192, 0.519, 'ink');
  b.blob(body, 0, 0.088, -0.564, 0.228, 0.231, 0.238, 'ink');
  b.stroke(body, [0, 0.122, -0.613], [0, -0.116, -0.079], 0.128, 0.141, 'fur', 'y', -0.067);
  const top = b.joint(hips, 0, topY, -0.667);
  b.blob(top, 0, -0.094, 0.034, 0.211, 0.207, 0.184, 'ink');
  b.blob(top, 0, 0, -0.093, 0.273, 0.203, 0.257, 'ink');
  b.blob(top, 0, -0.066, -0.287, 0.138, 0.092, 0.157, 'ink');
  b.blob(top, 0, -0.048, -0.419, 0.051, 0.032, 0.034, 'kohl');
  b.blob(top, 0.011, -0.031, -0.449, 0.016, 0.007, 0.005, 'slate');
  const eyes = sides.map((s) => {
    b.stroke(top, [s * 0.13, 0.08, -0.045], [s * 0.263, 0.245, 0.204], 0.113, 0.075, 'ink', 'x', s * 0.034);
    b.stroke(
      top,
      [s * 0.185, 0.123, -0.069],
      [s * 0.263, 0.223, 0.139],
      0.061,
      0.041,
      'plume',
      'x',
      s * 0.026,
    );
    b.stroke(top, [s * 0.029, 0.041, -0.345], [s * 0.248, 0.136, -0.154], 0.027, 0.03, 'gold', 'z', -0.038);
    b.stroke(
      top,
      [s * 0.074, -0.082, -0.274],
      [s * 0.323, -0.005, 0.19],
      0.093,
      0.094,
      'fur',
      'x',
      s * 0.077,
    );
    b.stroke(
      top,
      [s * 0.155, -0.073, -0.251],
      [s * 0.302, 0.033, 0.065],
      0.04,
      0.051,
      'plume',
      'x',
      s * 0.033,
    );
    b.stroke(
      top,
      [s * 0.072, -0.078, -0.386],
      [s * 0.28, -0.113, -0.176],
      0.008,
      0.012,
      'gold',
      'x',
      s * 0.048,
    );
    b.stroke(top, [s * 0.031, -0.103, -0.422], [s * 0.125, -0.089, -0.311], 0.01, 0.014, 'kohl', 'y', -0.011);
    for (let i = 0; i < 3; i++) {
      b.stroke(
        body,
        [s * 0.116, 0.176, -0.627 + i * 0.181],
        [s * 0.219, 0.042, -0.316 + i * 0.178],
        0.038,
        0.042,
        'plume',
        'x',
        s * 0.03,
      );
    }
    return orbit(b, top, s, 0.131, -0.006, -0.302, 0.53, 0.23, 0.075, 0.04);
  });
  b.stroke(top, [0, 0.071, -0.334], [0, 0.175, -0.17], 0.028, 0.029, 'b');
  b.stroke(top, [0, -0.101, -0.221], [0, -0.33, -0.071], 0.125, 0.092, 'fur');
  const glow = heart(b, top, -0.212, -0.229, 0.51);
  const tail = b.joint(body, 0, 0.065, 0.051);
  b.stroke(tail, [0, 0, -0.127], [0, 0.198, 0.682], 0.097, 0.112, 'ink', 'y', -0.133);
  const tailTip = b.joint(tail, 0, 0.061, 0.427);
  b.blob(tailTip, 0, 0, 0.008, 0.101, 0.076, 0.062, 'gold').rotation.x = -0.51;
  for (const i of [-1, 0, 1]) {
    const s = Math.abs(i);
    b.stroke(
      tailTip,
      [0, -0.033, -0.064],
      [i * 0.126, 0.467 - s * 0.111, 0.679 - s * 0.042],
      s ? 0.111 : 0.163,
      s ? 0.093 : 0.159,
      s ? 'fur' : 'plume',
      'x',
      i * 0.084 + 0.063,
    );
  }
  const pawRig = (s: number) => {
    const up = b.joint(hips, s * 0.136, 0, -0.574),
      lo = b.joint(up, 0, -0.145, 0);
    b.stroke(up, [0, 0.152, 0], [0, -0.223, 0.031], 0.085, 0.087, 'ink');
    b.blob(lo, 0, -0.057, 0, 0.046, 0.128, 0.058, 'ink');
    b.blob(lo, 0, -0.072, 0, 0.061, 0.018, 0.064, 'gold');
    const contact = b.joint(lo, 0, -0.129, 0);
    paw(b, contact, 0.07);
    return [up, lo, contact] as const;
  };
  const [armL, foreL, pawL] = pawRig(-1),
    [armR, foreR, pawR] = pawRig(1);
  return {
    root,
    hips,
    body,
    top,
    ...feet,
    glow,
    eyes,
    drips: [],
    hipsY,
    topY,
    parts: b.parts,
    kind: { type: 'brute', giant: false, tail, tailTip, armL, armR, foreL, foreR, paws: [pawL, pawR] },
    fit: 1,
  };
}

/** 墨吐. A crested ink bird with tucked flight feathers and a luminous throat. */
export function buildSpitter(): Rig {
  const b = new RigBuilder();
  const root = new THREE.Object3D();
  const hipsY = 0.41;
  const hips = b.joint(root, 0, hipsY, 0);
  const feet = legs(b, hips, 0.135, 0.202, 0.19, 0.061, true);
  const body = b.joint(hips, 0, 0, 0);
  b.stroke(body, [0, -0.065, 0.068], [0, 1.151, -0.137], 0.33, 0.326, 'ink');
  const tail = b.joint(body, 0, 0.322, 0.207);
  b.stroke(tail, [0, -0.03, -0.16], [0, 0.047, 0.972], 0.17, 0.105, 'fur', 'y', -0.119);

  const wings = [-1, 1].map((s) => {
    b.stroke(tail, [s * 0.076, 0, -0.07], [s * 0.255, -0.106, 0.755], 0.104, 0.066, 'plume', 'y', -0.068);
    b.stroke(tail, [s * 0.028, 0.069, 0.052], [s * 0.171, -0.058, 0.694], 0.055, 0.045, 'plume', 'y', -0.064);
    const wing = b.joint(body, s * 0.206, 0.492, -0.054);
    // The tips separate as the wing lifts, while the coverts stay buried in the shoulder.
    b.stroke(wing, [0, 0.016, -0.044], [s * 0.16, -0.557, 0.443], 0.158, 0.08, 'fur', 'x', s * 0.045);
    b.stroke(wing, [0, 0.074, -0.082], [s * 0.224, -0.411, 0.596], 0.174, 0.096, 'fur', 'x', s * 0.057);
    b.stroke(wing, [0, 0.132, -0.034], [s * 0.25, -0.213, 0.602], 0.158, 0.104, 'fur', 'x', s * 0.066);
    b.stroke(
      wing,
      [s * 0.045, 0.095, -0.038],
      [s * 0.212, -0.26, 0.325],
      0.148,
      0.084,
      'plume',
      'x',
      s * 0.048,
    );
    b.stroke(wing, [s * 0.124, 0.058, -0.056], [s * 0.218, -0.235, 0.28], 0.063, 0.053, 'ink', 'x');
    b.stroke(wing, [s * 0.109, 0.031, -0.097], [s * 0.201, -0.157, 0.26], 0.038, 0.038, 'gold', 'x');
    b.stroke(wing, [0, 0.149, -0.062], [s * 0.219, -0.066, 0.324], 0.109, 0.114, 'fur', 'x', s * 0.036);
    b.stroke(wing, [s * 0.23, -0.14, 0.185], [s * 0.274, -0.422, 0.58], 0.048, 0.032, 'b', 'x');
    b.stroke(body, [s * 0.135, 0.658, 0.049], [s * 0.019, 0.337, 0.425], 0.106, 0.071, 'fur', 'z', 0.112);
    // The bib sweeps behind the breast, framing the glowing throat.
    b.stroke(body, [s * 0.156, 0.657, -0.137], [s * 0.107, 0.15, -0.298], 0.108, 0.087, 'plume');
    b.stroke(body, [s * 0.195, 0.582, -0.209], [0, 0.257, -0.319], 0.024, 0.036, 'gold', 'z', -0.048);
    return wing;
  });

  const topY = 0.69;
  const top = b.joint(hips, 0, topY, -0.064);
  const neck = b.joint(top, 0, 0, 0);
  neck.rotation.x = NECK;
  b.stroke(neck, [0, 0.227, 0], [0, -0.594, -0.028], 0.187, 0.184, 'ink');
  const glow = b.joint(neck, 0, -0.105, 0.146);
  b.stroke(glow, [0, -0.126, 0], [0, 0.2, 0.064], 0.095, 0.069, 'gold');
  b.stroke(glow, [0, -0.108, 0.039], [0, 0.164, 0.096], 0.078, 0.054, 'jewel');
  b.blob(glow, -0.023, -0.064, 0.095, 0.015, 0.026, 0.009, 'spark');
  const head = b.joint(neck, 0, -0.444, 0);
  head.rotation.x = -NECK;
  b.blob(head, 0, 0.018, -0.028, 0.24, 0.201, 0.246, 'ink');
  const crest = b.joint(head, 0, 0.135, 0);
  b.stroke(crest, [0, -0.021, -0.123], [0, 0.232, 0.487], 0.093, 0.082, 'ink', 'y');
  b.stroke(crest, [0, 0.024, -0.115], [0, 0.213, 0.347], 0.038, 0.062, 'plume', 'y', 0.054);
  const eyes = [-1, 1].map((s) => {
    b.stroke(crest, [s * 0.071, -0.063, -0.095], [s * 0.323, 0.185, 0.305], 0.111, 0.086, 'fur', 'y', 0.044);
    b.stroke(
      crest,
      [s * 0.111, -0.007, -0.104],
      [s * 0.291, 0.156, 0.207],
      0.058,
      0.058,
      'plume',
      'y',
      0.037,
    );
    b.stroke(head, [s * 0.121, 0.031, -0.131], [s * 0.347, -0.058, 0.235], 0.11, 0.073, 'ink', 'y');
    b.stroke(
      head,
      [s * 0.115, -0.034, -0.154],
      [s * 0.259, -0.201, 0.139],
      0.082,
      0.066,
      'plume',
      'x',
      s * 0.036,
    );
    b.stroke(head, [s * 0.041, 0.049, -0.26], [s * 0.266, 0.144, -0.119], 0.025, 0.02, 'gold', 'z', -0.024);
    b.stroke(
      head,
      [s * 0.165, -0.053, -0.189],
      [s * 0.296, -0.068, 0.038],
      0.027,
      0.035,
      'light',
      'y',
      -0.018,
    );
    b.stroke(
      head,
      [s * 0.168, -0.071, -0.199],
      [s * 0.285, -0.128, 0.065],
      0.011,
      0.016,
      'gold',
      'y',
      -0.026,
    );
    for (let i = 0; i < 3; i++) {
      b.blob(head, s * (0.065 + 0.026 * i), 0.123 + 0.023 * i, -0.209 + 0.029 * i, 0.015, 0.014, 0.019, 'b');
      b.stroke(
        wings[s === -1 ? 0 : 1]!,
        [s * 0.13, -0.065 + 0.066 * i, 0.035],
        [s * (0.181 + 0.041 * i), -0.606 + 0.153 * i, 0.496 + 0.117 * i],
        0.051,
        0.047,
        'plume',
        'x',
        s * 0.072,
      );
    }
    return orbit(b, head, s, 0.115, 0.007, -0.237, 0.54, 0.24, 0.06, 0.046);
  });
  b.stroke(head, [0, 0.071, -0.262], [0, 0.212, -0.154], 0.034, 0.03, 'b');
  b.stroke(head, [0, -0.058, -0.177], [0, -0.113, -0.64], 0.081, 0.054, 'horn', 'y', 0.013);
  b.stroke(head, [0, -0.033, -0.254], [0, -0.106, -0.604], 0.026, 0.023, 'gold', 'y', 0.016);
  const jaw = b.joint(head, 0, -0.096, -0.192);
  b.stroke(jaw, [0, 0, 0], [0, -0.018, -0.413], 0.062, 0.029, 'slate', 'y', -0.011);
  return {
    root,
    hips,
    body,
    top,
    ...feet,
    glow,
    eyes,
    drips: drips(b, body, [
      [-0.069, -0.018, 0.036],
      [0.098, 0.026, 0.13],
    ]),
    hipsY,
    topY,
    parts: b.parts,
    kind: { type: 'spitter', neck, head, jaw, wings, crest, tail },
    fit: 1,
  };
}
