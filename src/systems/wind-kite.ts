import * as THREE from 'three';
import { kiteSail } from '@/content/wind-kite';
import { NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import { WINDS, BRAID, weave, type WindBook } from '@/world/wind-line';
import type { WindFlight } from '@/shell/journal/wind';
import type { PlayerApi } from '@/game/types';

// All displacements stay in local metres even on the far side of the planet.
const tmp = new THREE.Vector3();
const unit = 0.0096;
const layer = (obj: THREE.Object3D) => {
  obj.layers.set(NO_SHADOW_LAYER);
};
const shade = (hex: string) => new THREE.Color(hex).convertLinearToSRGB();
const blend = THREE.MathUtils.lerp;

/** The paint pass reads fish pigment as (light, green, -2-red, blue).
 * Plain RGBA would be interpreted as a palette slot and a surface normal.
 * No alpha blending into encoded neighbours, even on the fine silk line. */
function dye(kind: 'sail' | 'trim' | 'line') {
  return new THREE.ShaderMaterial({
    uniforms: { pattern: { value: null as THREE.Texture | null }, tint: { value: new THREE.Color(1, 1, 1) } },
    defines: kind === 'sail' ? { SAIL: 1 } : {},
    side: THREE.DoubleSide,
    vertexColors: kind !== 'line',
    vertexShader: `
      varying vec2 st;
      varying vec3 pigment;
      uniform vec3 tint;
      void main(){
        pigment=tint;
        #ifdef USE_COLOR
          pigment*=color;
        #endif
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec3 pigment;
      uniform sampler2D pattern;
      void main(){
        vec3 c=pigment;
        #ifdef SAIL
          vec4 silk=texture2D(pattern,st);
          if(silk.a<.48) discard;
          c*=silk.rgb;
        #endif
        gl_FragColor=vec4(.82,c.g,-2.-c.r,c.b);
      }`,
  });
}

function paperPoint(out: THREE.Vector3, x: number, y: number, t: number, load: number, speed: number) {
  const span = Math.abs(x) / 138;
  const u = Math.max(0, (y - 51) / 100);
  const bow = (1 - load * 0.37) * 0.19;
  const beat = t * (2.5 + 0.15 * speed);
  const flap = Math.sin(beat - 3 * span + 0.002 * x);
  const tail = Math.sin(beat * 1.5 - 4.5 * u);
  const sway = u * u * (0.1 + 0.11 * load);
  // Convex bamboo spine, two independently flapping shoulders, soft tail
  // supported at its root and free to turn at the trailing edge.
  out.set(
    x * unit * (1 - 0.048 * span * span) - sway * tail,
    -y * unit + 0.047 * span * flap + 0.074 * u * u,
    0.06 - bow * span * span + 0.14 * span * span * flap - 0.00001 * y * y + (0.17 + 0.1 * load) * u * tail,
  );
  return out;
}

function line(points: number, material: THREE.ShaderMaterial) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(points * 3), 3).setUsage(THREE.DynamicDrawUsage),
  );
  const l = new THREE.Line(g, material);
  l.frustumCulled = false;
  layer(l);
  return l;
}

/** Narrow, double-faced woven bands. The optional four-colour band follows
 * the actual order in which this traveller let out the line. */
export class Streamer {
  readonly root = new THREE.Group();
  private readonly cloth = dye('trim');
  private readonly silk: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private pattern?: number;
  private ids: number[] = [];
  constructor(private readonly onFish = false) {
    for (let i = 0; i < 2; i++) {
      const g = new THREE.PlaneGeometry(1, 1, 4, 20);
      g.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3), 3),
      );
      (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
      const ribbon = new THREE.Mesh(g, this.cloth);
      ribbon.frustumCulled = false;
      ribbon.name = 'journey:silk';
      this.silk.push(ribbon);
      layer(ribbon);
      this.root.add(ribbon);
    }
  }

  update(book: WindBook, t: number, night: boolean, id = book.ribbon) {
    this.root.visible = id !== undefined;
    if (id === undefined) return;
    const long = id === BRAID || id % 2 === 1;
    if (this.pattern !== id) {
      this.pattern = id;
      this.ids = id === BRAID ? weave(book) : [Math.floor(id / 2)];
      for (const [s, mesh] of this.silk.entries()) {
        const rgb = mesh.geometry.attributes.color!;
        for (let i = 0; i < rgb.count; i++) {
          const v = Math.floor(i / 5) / 21;
          const zone = this.ids[Math.floor(v * this.ids.length)]!;
          const dyes = WINDS[zone]!;
          const c = shade(
            i % 5 === 0 || i % 5 === 4 || (v > 0.82 && v < 0.88) ? dyes.light : s ? dyes.ink : dyes.silk,
          );
          rgb.setXYZ(i, c.r, c.g, c.b);
        }
        rgb.needsUpdate = true;
      }
    }
    this.cloth.uniforms.tint!.value.setScalar(night ? 1.64 : 1.06);
    for (const [s, m] of this.silk.entries()) {
      const position = m.geometry.attributes.position!;
      const length = (long ? 1.1 : 0.56) * (1 - s * 0.22);
      for (let i = 0; i < position.count; i++) {
        const v = Math.floor(i / 5) / 20,
          u = [-1, -0.8, 0, 0.8, 1][i % 5]!;
        const wave = 4.6 * t - 6 * v + s * 0.7;
        const width = (long ? 0.055 : 0.062) * u * (1 - 0.2 * v);
        const pull = length * v;
        const sag = length * (-0.19 * v - 0.26 * Math.sin(v * Math.PI));
        const curl = Math.sin(wave) * v * 0.1;
        const seam = (s ? 1 : -1) * 0.2 * v;
        if (this.onFish)
          position.setXYZ(
            i,
            -pull,
            sag + seam + curl + width * Math.cos(0.67 * Math.cos(wave)),
            seam + width * 0.45 + curl * 0.53,
          );
        else
          position.setXYZ(
            i,
            seam + width + curl * 0.64,
            -pull + 0.06 * Math.sin(wave - 1) * v,
            0.19 * v + curl + 0.6 * width * Math.cos(wave),
          );
      }
      position.needsUpdate = true;
    }
  }

  dispose() {
    this.root.removeFromParent();
    for (const m of this.silk) m.geometry.dispose();
    this.cloth.dispose();
  }
}

const spindle = new THREE.Vector3(),
  reach = new THREE.Vector3(),
  radial = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
/** The left hand holds the end of the axle. The line must leave the thread
 * cylinder tangentially, between the two wooden flanges, for any arm span. */
export function unwind(
  origin: THREE.Vector3,
  fingers: THREE.Vector3,
  yaw: number,
  hub: THREE.Vector3,
  orientation: THREE.Quaternion,
  from: THREE.Vector3,
) {
  reach.subVectors(fingers, origin);
  const distance = reach.length();
  if (distance < 0.12) {
    hub.copy(origin);
    orientation.identity();
    from.copy(origin);
    return;
  }
  reach.normalize();
  spindle.set(Math.cos(yaw), 0, -Math.sin(yaw)).projectOnPlane(reach);
  if (spindle.lengthSq() < 0.0001) spindle.copy(up).projectOnPlane(reach);
  const offset = 0.088;
  const along = offset / distance;
  spindle.setLength(Math.sqrt(1 - along * along)).addScaledVector(reach, along);
  orientation.setFromUnitVectors(up, spindle);
  hub.copy(origin).addScaledVector(spindle, offset);
  reach.subVectors(fingers, hub);
  const radius = 0.054;
  const tilt = radius / reach.length();
  radial.crossVectors(reach, spindle).normalize();
  from
    .copy(hub)
    .addScaledVector(radial, radius * Math.sqrt(1 - tilt * tilt))
    .addScaledVector(reach.normalize(), radius * tilt);
}

/** Two turned wooden rims and fine amber silk wound around a dark core. */
function spool() {
  const profile: [number, number][] = [
    [0, -0.108],
    [0.022, -0.108],
    [0.024, -0.087],
    [0.078, -0.087],
    [0.08, -0.071],
    [0.052, -0.065],
  ];
  for (let i = 0; i < 17; i++) profile.push([i % 2 ? 0.052 : 0.054, -0.059 + 0.118 * (i / 16)]);
  profile.push(
    [0.052, 0.064],
    [0.08, 0.071],
    [0.078, 0.087],
    [0.063, 0.087],
    [0.059, 0.087],
    [0.054, 0.087],
    [0.027, 0.087],
    [0.022, 0.104],
    [0, 0.104],
  );
  const g = new THREE.LatheGeometry(
    profile.map(([r, h]) => new THREE.Vector2(r, h)),
    18,
  );
  const colors = [];
  for (let i = 0; i < g.attributes.position!.count; i++) {
    const offset = i % profile.length,
      y = Math.abs(profile[offset]![1]);
    const r = profile[offset]![0];
    const c = shade(
      y < 0.068
        ? r < 0.054
          ? '#c77b3d'
          : '#ffda93'
        : r === 0.059
          ? '#fbcb6b'
          : y <= 0.087 && r > 0.026
            ? '#b4542d'
            : '#674239',
    );
    c.multiplyScalar(0.9 + 0.15 * Math.sin((Math.PI * 2 * (i - offset)) / profile.length / 18));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const reel = new THREE.Mesh(g, dye('trim'));
  reel.name = 'journey:reel';
  layer(reel);
  return reel;
}

export class WindKite {
  readonly root = new THREE.Group();
  private readonly frame = new THREE.Group();
  private readonly paper = dye('sail');
  private readonly canvas = new THREE.PlaneGeometry(2.78, 2.78, 40, 44);
  private readonly sail = new THREE.Mesh(this.canvas, this.paper);
  private readonly twine = dye('line');
  private readonly cord = line(23, this.twine);
  private readonly reel = spool();
  private readonly bridle = line(5, this.twine);
  private readonly streamers = new Streamer();
  private face = -1;
  private readonly maps = new Map<number, THREE.Texture>();
  private readonly start = new THREE.Vector3();
  private readonly unwindAt = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  constructor() {
    this.root.name = 'journey:fish-kite';
    this.root.add(this.frame, this.cord, this.reel);
    this.frame.add(this.sail, this.bridle, this.streamers.root);
    this.sail.name = 'journey:sail';
    this.sail.frustumCulled = false;
    layer(this.sail);
    const p = this.canvas.attributes.position!;
    this.canvas.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    (p as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  }

  private silk(face: number) {
    this.face = face;
    let map = this.maps.get(face);
    if (!map) {
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(kiteSail(face));
      map = new THREE.TextureLoader().load(src);
      map.colorSpace = THREE.NoColorSpace;
      map.anisotropy = 4;
      this.maps.set(face, map);
    }
    this.paper.uniforms.pattern!.value = map;
  }

  update(f: WindFlight, p: PlayerApi, book: WindBook, night: boolean) {
    if (this.face !== f.face) this.silk(f.face);
    this.sail.visible = !!this.paper.uniforms.pattern!.value?.image;
    const { reel: r, yaw, air } = f;
    const t = r.elapsed,
      v = r.height,
      wind = air.speed;
    const load = r.flying ? 0.82 : r.draw;
    const drift = Math.sin(1.26 * t + 0.17 * wind);
    const d = 3.56 - r.draw * 0.66 * (r.flying ? 0 : 1) + v * 2.42;
    const across = 0.45 + 0.34 * drift + 0.44 * Math.sin(yaw - air.yaw);
    const lift = 1.02 + v * 2.73 + 0.1 * Math.sin(t * 2.4);
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    this.root.position.copy(p.eye);
    this.frame.position.set(-d * sin + across * cos, lift, -d * cos - across * sin);
    this.frame.rotation.set(
      0.23 + v * 0.24 + 0.05 * drift,
      yaw + 0.11 * Math.cos(1.4 * t),
      -0.19 * drift + 0.05 * Math.cos(2.6 * t),
      'YXZ',
    );
    this.paper.uniforms.tint!.value.setScalar(night ? 1.72 : 1.08);
    const uv = this.canvas.attributes.uv!,
      pos = this.canvas.attributes.position!,
      col = this.canvas.attributes.color!;
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i) * 288 - 144,
        y = (1 - uv.getY(i)) * 288 - 118;
      paperPoint(tmp, x, y, t, load, wind);
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      const bright = 0.96 + 0.035 * Math.cos(x * 0.3 + y * 0.027) + 0.09 * tmp.z;
      col.setXYZ(i, bright, bright, bright);
    }
    pos.needsUpdate = col.needsUpdate = true;
    this.twine.uniforms.tint!.value.setRGB(night ? 1.6 : 0.47, night ? 1.3 : 0.33, night ? 0.86 : 0.18);
    const bridle = this.bridle.geometry.attributes.position!;
    for (const [i, x, y] of [
      [0, -37, -39],
      [2, 37, -39],
      [4, 0, 42],
    ] as const) {
      paperPoint(tmp, x, y, t, load, wind);
      bridle.setXYZ(i, tmp.x, tmp.y, tmp.z + 0.01);
    }
    bridle.setXYZ(1, 0, 0.062, 0.39);
    bridle.setXYZ(3, 0, 0.062, 0.39);
    bridle.needsUpdate = true;
    this.end.set(0, 0.062, 0.39).applyQuaternion(this.frame.quaternion).add(this.frame.position);
    const gripping = f.grip.posed && f.grip.palm.distanceToSquared(p.eye) < 3;
    if (gripping || f.grip.mouth) this.start.copy(f.grip.palm).sub(p.eye);
    else this.start.set(0.3 * cos - 0.2 * sin, -0.47, -0.3 * sin - 0.2 * cos);
    this.reel.visible = gripping;
    if (gripping) {
      unwind(
        tmp.copy(f.grip.spool).sub(p.eye),
        this.start,
        yaw,
        this.reel.position,
        this.reel.quaternion,
        this.unwindAt,
      );
    }
    const thread = this.cord.geometry.attributes.position!;
    const from = gripping ? this.unwindAt : this.start;
    thread.setXYZ(0, from.x, from.y, from.z);
    for (let i = 1; i < thread.count; i++) {
      const u = (i - 1) / (thread.count - 2);
      const curve = (1 - load) * Math.sin(u * Math.PI);
      thread.setXYZ(
        i,
        blend(this.start.x, this.end.x, u) + 0.068 * curve * drift,
        blend(this.start.y, this.end.y, u) - 0.43 * curve,
        blend(this.start.z, this.end.z, u) + 0.033 * curve,
      );
    }
    thread.needsUpdate = true;
    paperPoint(this.streamers.root.position, 0, 60, t, load, wind);
    this.streamers.root.scale.setScalar(0.88 + 0.73 * load);
    this.streamers.update(
      book,
      t,
      night,
      2 * f.face + Number(r.flying === 'high' || (!r.flying && r.draw >= 0.78)),
    );
  }
  dispose() {
    this.root.removeFromParent();
    this.streamers.dispose();
    for (const map of this.maps.values()) map.dispose();
    this.canvas.dispose();
    this.cord.geometry.dispose();
    this.bridle.geometry.dispose();
    this.paper.dispose();
    this.twine.dispose();
    this.reel.geometry.dispose();
    this.reel.material.dispose();
  }
}
