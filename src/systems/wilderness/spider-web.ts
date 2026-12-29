import * as THREE from 'three';

// Direction from the sternum to each tarsus in the resting pose. Continue
// those eight lines out through the capture spiral to carry the spider.
const legs = [
  [0.626, 1.102],
  [0.886, 0.881],
  [0.944, -0.641],
  [0.742, -1.091],
] as const;

/** One tilted orb. Both the silk and the animal use the same tangent plane. */
export function spiderWeb(
  stump: { x: number; z: number },
  foot: THREE.Vector3,
  ground: (x: number, z: number) => number,
) {
  const span = foot.x - stump.x;
  const tip = new THREE.Vector3(stump.x + span * 0.24, ground(stump.x, stump.z) + span * 0.53, stump.z);
  function anchor(d: number) {
    const x = foot.x + 0.26,
      z = foot.z + d;
    return new THREE.Vector3(x, ground(x, z) + 0.03, z);
  }
  const left = anchor(-0.54),
    right = anchor(0.54);
  const base = left.clone().lerp(right, 0.5);
  const hub = tip.clone().lerp(base, 0.607);
  const z = base.clone().sub(tip).normalize();
  const y = z.clone().cross(left.clone().sub(right)).normalize();
  const x = y.clone().cross(z);
  const orientation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const lines: THREE.Vector3[] = [];
  const frame = [tip, left, right];
  const directions: number[] = [];
  // A radial ends where its ray meets the outer guy lines. Only the last
  // turns of the spiral are pulled towards the triangular outline.
  for (const [a, b] of legs) directions.push(Math.atan2(a, b), Math.atan2(-a, b));
  for (const p of frame) {
    const ray = p.clone().sub(hub);
    directions.push(Math.atan2(ray.dot(x), ray.dot(z)));
  }
  directions.sort((a, b) => a - b);
  const rays: THREE.Vector3[] = [];
  const raycaster = new THREE.Ray(hub);
  const hit = new THREE.Vector3();
  const full = Math.PI * 2;
  for (const [i, from] of directions.entries()) {
    const to = directions[i + 1] ?? directions[0]! + full;
    const steps = Math.max(1, Math.round((to - from) / 0.302));
    for (let j = 0; j < steps; j++) {
      const angle = from + ((to - from) * (j + (j ? 0.096 * Math.sin(6.1 * i + 2.1 * j) : 0))) / steps;
      raycaster.direction.copy(x).multiplyScalar(Math.sin(angle)).addScaledVector(z, Math.cos(angle));
      for (let k = 0; k < 3; k++) {
        const d = raycaster.distanceSqToSegment(frame[k]!, frame[(k + 1) % 3]!, undefined, hit);
        if (d < 1e-8) {
          rays.push(hit.clone().sub(hub));
          lines.push(hub, hit.clone());
          break;
        }
      }
    }
  }
  const short = Math.min(...rays.map((r) => r.length()));
  let last: THREE.Vector3 | undefined;
  for (let i = 0; i < rays.length * 12; i++) {
    const r = rays[i % rays.length]!;
    const turn = i / rays.length;
    const radius = 0.025 + 0.914 * Math.pow(turn / 12, 1.114);
    const distance = radius * (short + Math.min(0.086, r.length() - short) * radius * radius);
    const u = hub.clone().addScaledVector(r, distance / r.length());
    if (last) {
      const slack = last
        .clone()
        .lerp(u, 0.5)
        .lerp(hub, 0.008 + 0.004 * Math.cos(8.32 * i));
      lines.push(last, slack, slack, u);
    }
    last = u;
  }
  lines.push(tip, left, left, right, right, tip);
  const web = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(lines),
    new THREE.LineBasicMaterial({ color: 0xd5d9c6, transparent: true, opacity: 0.32, depthWrite: false }),
  );
  return Object.assign(web, { hub, orientation, normal: y });
}
