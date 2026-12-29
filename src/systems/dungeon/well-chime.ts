import * as THREE from 'three';
import { color, PAPER_GLOW, type ColorKey } from '@/content/palette';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';

const PIVOT = 1.89;

/** The beam under a village roof is 2.15m above the plaza. The bell stays
 * attached to it. Only the hammer and the pierced wind plate can move. */
export function wellChime() {
  let g = new GeometryBuilder();
  const m = new THREE.Matrix4();
  const piece = (
    geometry: THREE.BufferGeometry,
    key: ColorKey,
    x: number,
    y: number,
    z = 0,
    glint = false,
  ) => {
    g.mesh(geometry, m.makeTranslation(x, y, z), color(key) + (glint ? PAPER_GLOW : 0), ALWAYS_COLOR);
    geometry.dispose();
  };
  const loop = (r: number, w: number) => new THREE.TorusGeometry(r, w, 5, 16);
  const band = (r: number, w: number, y: number, key: ColorKey) =>
    piece(loop(r, w).rotateX(Math.PI / 2), key, 0, y);
  const stud = (r: number) => new THREE.IcosahedronGeometry(r);
  // Interlocked rings. The socket lets into the lower face of the timber.
  piece(new THREE.CylinderGeometry(0.057, 0.042, 0.054, 8), 'brown', 0, 2.154);
  piece(loop(0.056, 0.013), 'yellow', 0, 2.087);
  piece(loop(0.05, 0.012).rotateY(Math.PI / 2), 'brown', 0, 2.022);
  // A hollow, stepped bronze skirt. It has a return on the inside so
  // looking up from the water shows a dark lip instead of a missing face.
  piece(
    new THREE.LatheGeometry(
      [
        [0.001, 1.963],
        [0.065, 1.953],
        [0.105, 1.89],
        [0.145, 1.781],
        [0.167, 1.784],
        [0.159, 1.811],
        [0.132, 1.843],
        [0.111, 1.939],
        [0.077, 1.978],
        [0.04, 1.987],
        [0.001, 1.989],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      16,
    ),
    'teal',
    0,
    0,
  );
  band(0.073, 0.012, 1.976, 'yellow');
  band(0.115, 0.009, 1.916, 'brown');
  band(0.164, 0.013, 1.788, 'yellow');
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    piece(
      new THREE.OctahedronGeometry(0.024).scale(1, 1.65, 1),
      'yellow',
      0.125 * Math.sin(a),
      1.867,
      0.125 * Math.cos(a),
    );
  }
  const frame = g.build();
  g = new GeometryBuilder();
  piece(new THREE.CylinderGeometry(0.01, 0.011, 0.326, 6), 'brown', 0, -0.078);
  piece(stud(0.053), 'brown', 0, -0.097);
  band(0.049, 0.009, -0.097, 'yellow');
  piece(stud(0.032), 'red', 0, -0.204);
  piece(loop(0.031, 0.009), 'yellow', 0, -0.256);

  // The head points along local +X. The two open slots are cut through the
  // bronze so that the tail and back fin remain legible from either bank.
  const body = new THREE.Shape();
  body.moveTo(0.289, 0.013);
  body.quadraticCurveTo(0.224, 0.112, 0.081, 0.123);
  body.quadraticCurveTo(0.025, 0.191, -0.104, 0.157);
  body.lineTo(-0.06, 0.099);
  body.quadraticCurveTo(-0.144, 0.066, -0.198, 0.032);
  body.quadraticCurveTo(-0.25, 0.123, -0.36, 0.128);
  body.quadraticCurveTo(-0.332, 0.049, -0.274, 0.004);
  body.quadraticCurveTo(-0.344, -0.063, -0.349, -0.153);
  body.quadraticCurveTo(-0.238, -0.106, -0.19, -0.034);
  body.quadraticCurveTo(-0.119, -0.079, -0.017, -0.105);
  body.lineTo(-0.046, -0.164);
  body.quadraticCurveTo(0.061, -0.16, 0.099, -0.104);
  body.quadraticCurveTo(0.216, -0.097, 0.285, -0.011);
  body.lineTo(0.264, 0);
  body.closePath();
  const slot = (x: number, y: number, l: number, h: number) => {
    const p = new THREE.Path();
    p.moveTo(x, y);
    p.quadraticCurveTo(x + l * 0.52, y + h * 1.24, x + l, y + h * 0.4);
    p.quadraticCurveTo(x + l * 0.64, y - h * 0.53, x, y);
    body.holes.push(p);
  };
  slot(-0.147, 0.012, 0.185, 0.066);
  slot(-0.096, -0.036, 0.155, 0.034);
  const center = -0.404;
  piece(
    new THREE.ExtrudeGeometry(body, {
      depth: 0.028,
      curveSegments: 5,
      bevelThickness: 0.006,
      bevelSize: 0.004,
      bevelSegments: 1,
    }),
    'yellow',
    0,
    center,
    -0.014,
  );
  for (const side of [-1, 1]) {
    piece(
      new THREE.TorusGeometry(0.063, 0.011, 5, 12, Math.PI * 0.85).rotateZ(1.87),
      'teal',
      0.165,
      center,
      0.021 * side,
    );
    piece(
      new THREE.CylinderGeometry(0.031, 0.031, 0.009, 12).rotateX(Math.PI / 2),
      'charcoal',
      0.198,
      center + 0.03,
      0.023 * side,
    );
    piece(stud(0.012), 'cream', 0.204, center + 0.036, 0.031 * side, true);
    for (const d of [-1, 1]) {
      piece(
        new THREE.OctahedronGeometry(0.022).scale(3, 0.74, 0.4).rotateZ(d * -0.77),
        'teal',
        -0.275,
        center + 0.075 * d,
        0.023 * side,
      );
    }
  }
  return { frame, seal: g.build(), y: PIVOT };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A physical pendulum, driven by the local gust. On hearing a reply the
 * fish takes its bearing. Releasing the trail lets the wind take over again. */
export class WellVane {
  private t = -Infinity;
  private yaw = 0;
  private velocity = 0;
  private lean = 0;
  private struck = -Infinity;
  private bearing?: number;

  ring(clock: number) {
    this.struck = clock;
  }

  update(leaf: THREE.Object3D, clock: number, wind: readonly [number, number], bearing?: number) {
    const dt = clock - this.t;
    const gust = Math.min(1, Math.hypot(...wind) / 10);
    const rough = Math.sin(clock * 2.7) + 0.45 * Math.sin(clock * 4.14);
    const facing = bearing ?? Math.atan2(wind[1], -wind[0]);
    const aim = facing + (bearing === undefined ? 0.21 : 0.027) * rough;
    if (dt > 0.5 || dt < 0) {
      this.yaw = aim;
      this.velocity = this.lean = 0;
    }
    if (bearing !== undefined && this.bearing === undefined) this.ring(clock);
    this.bearing = bearing;
    this.t = clock;
    const age = clock - this.struck;
    const strike = age >= 0 && age < 4 ? 0.42 * Math.exp(-2.2 * age) * Math.sin(age * 9.2) : 0;
    const target = (0.025 + 0.074 * gust) * (1 + 0.55 * rough);
    // Bounded integration keeps the pivot quiet when the renderer skips a frame.
    let remaining = Math.min(0.1, dt);
    while (remaining > 0) {
      const h = Math.min(1 / 60, remaining);
      this.velocity += ((target - this.lean) * 32 - this.velocity * 2.8) * h;
      this.lean += this.velocity * h;
      this.yaw = wrap(
        this.yaw + wrap(aim - this.yaw) * (1 - Math.exp(-h * (bearing === undefined ? 2.5 : 5.6))),
      );
      remaining -= h;
    }
    leaf.rotation.set(0.023 * rough + strike, this.yaw, -this.lean + strike * 0.54, 'YXZ');
  }
}

/** The seal is legible on both faces. Follow the shorter turn when a
 * visitor crosses behind the well. */
export function turnWell(yaw: number, x: number, z: number, dt: number, t: number) {
  const d = x * x + z * z;
  if (d < 0.32) return yaw;
  const next =
    d < 16 * 16 ? Math.atan2(x, z) + 0.14 * Math.sin(t * 1.2) : Math.PI / 4 + 0.42 * Math.sin(t * 1.2);
  const delta = wrap((next - yaw) * 2) / 2;
  return wrap(yaw + delta * (dt < 0 ? 1 : 1 - Math.exp(-dt * 4)));
}
