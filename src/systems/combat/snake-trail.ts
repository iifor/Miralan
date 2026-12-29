import * as THREE from 'three';

type Terrain = { heightAt(x: number, z: number): number };
type Link = {
  steer: THREE.Object3D;
  spine: THREE.Object3D;
  restY: number;
  bearing: number;
};
const wave = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const point = new THREE.Vector3();
const delta = new THREE.Vector3();

/** A plane turn spreads from the head toward the tail, overlaid on the
 * wave in the clip. The steering pivots are outside the mixer's tracks.
 * Repeating a pose must never integrate the same curvature twice. */
export class SnakeTrail {
  private readonly body: THREE.Object3D;
  private readonly chain: Link[] = [];
  private previous?: number;
  private phase = 0;

  constructor(
    model: THREE.Object3D,
    private readonly crawl: THREE.AnimationAction,
    private readonly sense: THREE.AnimationAction,
    private readonly wavelength: number,
  ) {
    this.body = model.getObjectByName('Body')!;
    for (let i = 0; ; i++) {
      const steer = model.getObjectByName('Steer' + i);
      if (!steer) break;
      const spine = steer.getObjectByName('Spine' + i)!;
      this.chain.push({ steer, spine, restY: steer.position.y, bearing: 0 });
    }
  }

  sample(
    mixer: THREE.AnimationMixer,
    pose: { x: number; y: number; z: number; yaw: number; t: number; stride: number },
    dt: number,
    scale: number,
    terrain?: Terrain,
  ) {
    const { stride, yaw, t } = pose;
    if (this.previous === undefined) {
      this.previous = yaw;
      for (const link of this.chain) link.bearing = yaw;
      mixer.stopAllAction();
      this.crawl.reset().play();
      this.sense.reset().play();
      this.phase = (0.217 * t) % 1;
    }
    this.phase = (this.phase + (dt * stride) / (scale * this.wavelength)) % 1;
    this.crawl.time = this.phase * this.crawl.getClip().duration;
    this.sense.time = t % this.sense.getClip().duration;
    mixer.update(0);
    const change = Math.atan2(Math.sin(yaw - this.previous), Math.cos(yaw - this.previous));
    const arc = this.previous + change;
    const steps = Math.max(1, Math.ceil(dt * 100));
    const follow = 1 - Math.exp((-(5.5 + stride / (scale * 0.131)) * dt) / steps);
    for (let j = 1; j <= steps; j++) {
      let course = this.previous + (change * j) / steps;
      for (const link of this.chain) {
        const lag = (link.bearing - course) * (1 - follow);
        link.bearing = course + THREE.MathUtils.clamp(lag, -0.087, 0.087);
        course = link.bearing;
      }
    }
    this.previous = arc;
    let facing = arc;
    for (const link of this.chain) {
      link.steer.rotation.y = link.bearing - facing;
      facing = link.bearing;
    }
    if (terrain) this.ground(pose, scale, terrain);
  }

  /** Sample the path every few vertebrae, not just at the pivot under
   * the elevated head. The neck and tail keep their sculpted taper. */
  private ground(p: { x: number; y: number; z: number; yaw: number }, scale: number, terrain: Terrain) {
    wave.setFromAxisAngle(up, p.yaw);
    point.copy(this.body.position).applyQuaternion(wave);
    let from = -1,
      last = 0;
    for (let i = 0; i < this.chain.length; i++) {
      const link = this.chain[i]!;
      delta.copy(link.steer.position);
      delta.y = link.restY;
      point.add(delta.applyQuaternion(wave));
      wave.multiply(link.steer.quaternion).multiply(link.spine.quaternion);
      if (i % 5 && i + 1 < this.chain.length) continue;
      const y = terrain.heightAt(p.x + scale * point.x, p.z + scale * point.z);
      const run = i - from;
      const rise = THREE.MathUtils.clamp(((y - p.y) / scale - last) / run, -0.105, 0.105);
      for (let j = from + 1; j <= i; j++) {
        const section = this.chain[j]!;
        section.steer.position.y = section.restY + rise;
      }
      last += rise * run;
      from = i;
    }
  }
}
