import * as THREE from 'three';

// All mesh sections and the two-link solver use these bind landmarks (metres).
export const WITHERS = new THREE.Vector3(0, 0.988, 0.387);
export const POLL = new THREE.Vector3(0, 0.649, 0.363);
export const HIP_Z = [0.376, -0.403] as const;
export const HIP_Y = [0.936, 0.909] as const;
export const HIP_X = [0.124, 0.131] as const;
export const UPPER = [0.45, 0.454] as const;
export const CANNON = [0.362, 0.358] as const;
export const SOLE = 0.475;
export const PASTERN = 0.123;
export const EYE = 0.021;
export const TAIL = new THREE.Vector3(0, 1.177, -0.595);
export const EAR = new THREE.Vector3(0.074, 0.087, -0.009);
export const joints = {
  trunk: 0,
  shoulder: 1,
  neck: 2,
  skull: 3,
  lid: 4,
  jaw: 5,
  leftEar: 6,
  rightEar: 7,
  tail: 8,
  leg: 9,
} as const;
export const jointOf = (i: number) => joints.leg + i * 2;

// Sections of the continuous chest and neck. The dorsal and ventral
// contours follow very different arcs as the head goes down. A bone per
// section keeps the throat from collapsing or doubling back at the fold.
export const cervical = joints.leg + 8;
type Arc = [dorsalY: number, dorsalZ: number, ventralY: number, ventralZ: number];
interface Section {
  width: number;
  tall: Arc;
  level: Arc;
  down: Arc;
}
export const sections: Section[] = [
  {
    width: 0.234,
    tall: [1.287, 0.182, 0.699, 0.219],
    level: [1.275, 0.185, 0.693, 0.212],
    down: [1.27, 0.185, 0.699, 0.206],
  },
  {
    width: 0.226,
    tall: [1.298, 0.22, 0.69, 0.303],
    level: [1.266, 0.236, 0.69, 0.285],
    down: [1.272, 0.25, 0.696, 0.27],
  },
  {
    width: 0.217,
    tall: [1.306, 0.26, 0.705, 0.402],
    level: [1.258, 0.301, 0.698, 0.373],
    down: [1.259, 0.329, 0.707, 0.33],
  },
  {
    width: 0.205,
    tall: [1.317, 0.299, 0.754, 0.497],
    level: [1.245, 0.388, 0.723, 0.456],
    down: [1.228, 0.423, 0.723, 0.375],
  },
  {
    width: 0.191,
    tall: [1.336, 0.336, 0.831, 0.568],
    level: [1.229, 0.47, 0.77, 0.52],
    down: [1.166, 0.521, 0.74, 0.414],
  },
  {
    width: 0.173,
    tall: [1.361, 0.372, 0.934, 0.616],
    level: [1.212, 0.549, 0.814, 0.582],
    down: [1.071, 0.605, 0.736, 0.45],
  },
  {
    width: 0.155,
    tall: [1.398, 0.405, 1.046, 0.645],
    level: [1.203, 0.622, 0.852, 0.654],
    down: [0.974, 0.673, 0.707, 0.487],
  },
  {
    width: 0.14,
    tall: [1.439, 0.435, 1.162, 0.675],
    level: [1.198, 0.694, 0.889, 0.719],
    down: [0.879, 0.729, 0.668, 0.519],
  },
  {
    width: 0.125,
    tall: [1.476, 0.466, 1.278, 0.705],
    level: [1.196, 0.77, 0.908, 0.792],
    down: [0.784, 0.781, 0.613, 0.561],
  },
];
export function collar(b: THREE.Bone, r: Section, dip: number) {
  const t = dip / 1.964;
  const a = (1 - 2 * t) * (1 - t),
    c = t * (2 * t - 1),
    m = 4 * t * (1 - t);
  const height = (k: number) => r.tall[k]! * a + r.level[k]! * m + r.down[k]! * c;
  const y = height(0),
    z = height(1),
    v = height(2),
    w = height(3);
  b.position.set(0, (y + v) * 0.5 - 1, (z + w) * 0.5);
  b.rotation.x = Math.atan2(z - w, y - v);
  const rest = Math.hypot(r.tall[0] - r.tall[2], r.tall[1] - r.tall[3]);
  b.scale.y = Math.hypot(y - v, z - w) / rest;
}
