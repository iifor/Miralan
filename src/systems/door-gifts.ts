import * as THREE from 'three';
import { PAPER_GLOW, type ColorKey } from '@/content/palette';
import { rubbingFor, type Cut } from '@/content/rubbings';
import { anecdote, type Companion } from '@/world/company';
import type { Journal } from '@/world/journey';
import type { CityScene } from './city/city-scene';
import { NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import { sculpt, carving } from './journey-carvings';

type Piece = ReturnType<typeof sculpt>;
type Hanger = { frame: THREE.Group; pendulum: THREE.Group; fin?: THREE.Mesh; mark: string };

function etch(g: Piece, cut: Cut, moon: boolean) {
  const key = moon ? 'sky' : 'yellow',
    z = moon ? 0.016 : 0.012;
  const pt = (x: number, y: number) => [x * 0.0033, -0.374 - y * 0.0033, z];
  for (const line of cut.strokes ?? []) {
    for (let i = 1; i < line.length; i++) g.rod(pt(...line[i - 1]!), pt(...line[i]!), 0.006, key, true);
  }
  for (const [x, y, r] of cut.spots ?? []) {
    const [u, v] = pt(x, y);
    g.part(new THREE.SphereGeometry(1, 10, 6).scale(r * 0.0033, r * 0.0033, 0.006), key, u, v, z, true);
  }
}

function tag(w: Companion) {
  const g = sculpt(PAPER_GLOW),
    { part, rod } = g;
  const knot = (x: number, y: number, z: number, size: number) => {
    for (const s of [-1, 1])
      part(
        new THREE.TorusGeometry(0.04 * size, 0.011 * size, 6, 14).scale(1, 0.63, 1).rotateZ(0.64 * s),
        'red',
        x + s * 0.032 * size,
        y + 0.018 * size,
        z,
      );
    part(new THREE.OctahedronGeometry(0.028 * size), 'yellow', x, y, z, true);
  };
  knot(0, -0.018, 0.01, 1);
  rod([0, 0, 0], [0, w.gift === 'fish' ? -0.326 : -0.187, 0], 0.009, 'red');
  if (!w.gift) {
    rod([0, -0.038, 0], [0.032, -0.235, 0], 0.009, 'red');
    part(new THREE.OctahedronGeometry(0.032), 'yellow', 0, -0.186, 0, true);
  }
  if (w.gift === 'stone' && w.print) {
    const cut = rubbingFor(w.print.template);
    part(new THREE.BoxGeometry(0.38, 0.48, 0.014), 'cream', 0, -0.375, 0, true);
    part(new THREE.BoxGeometry(0.326, 0.39, 0.018), 'slateTile', 0, -0.378, 0);
    for (const y of [-0.139, -0.605]) rod([-0.21, y, 0], [0.21, y, 0], 0.014, 'brown');
    rod([-0.191, -0.139, 0.018], [0.191, -0.139, 0.018], 0.009, 'red');
    if (w.print.light !== 'moon') etch(g, cut.sun, false);
    if (w.print.light !== 'sun') etch(g, cut.moon, true);
    knot(0, -0.142, 0.025, 0.57);
  }
  if (w.gift === 'knot') {
    for (const s of [-1, 1]) {
      const key = s === 1 ? 'green' : 'teal';
      // Two folded blades, with a straw-coloured midrib. The dry blades
      // should stay recognisable even after winter changes the meadow dye.
      const loop = (r: number, t: number) =>
        new THREE.TorusGeometry(r, t, 8, 26).scale(1, 0.49, 1).rotateZ(s * 0.75);
      part(loop(0.14, 0.032), key, s * 0.109, -0.255, 0, true);
      part(loop(0.147, 0.009), 'yellow', s * 0.109, -0.255, 0.029, true);
      const end = [s * 0.185, s === 1 ? -0.568 : -0.639, -0.016];
      rod([0, -0.342, 0], end, 0.028, key, true);
      part(
        new THREE.OctahedronGeometry(1).scale(0.044, 0.105, 0.023).rotateZ(s * 0.61),
        key,
        end[0],
        end[1],
        end[2],
        true,
      );
      rod([0, -0.335, 0.028], [end[0]!, end[1]!, 0.01], 0.009, 'yellow', true);
      rod([0, -0.351, 0], [s * 0.05, -0.54, 0.01], 0.012, 'yellow', true);
    }
    knot(0, -0.35, 0.024, 1.32);
  }
  if (w.gift === 'kite') {
    const triangle = (a: number[], b: number[], c: number[], key: ColorKey, z: number) => {
      const shape = new THREE.Shape([a, b, c].map(([x, y]) => new THREE.Vector2(x, y)));
      part(new THREE.ExtrudeGeometry(shape, { depth: 0.007, bevelEnabled: false }), key, 0, 0, z, true);
    };
    const frame = [
      [0, -0.118],
      [0.274, -0.294],
      [0, -0.54],
      [-0.274, -0.294],
    ];
    for (let i = 0; i < 4; i++) {
      const a = frame[i]!,
        b = frame[(i + 1) % 4]!;
      triangle(a, b, [0, -0.294], i % 2 ? 'red' : 'yellow', 0);
      rod([...a, 0.009], [...b, 0.009], 0.009, 'brown');
    }
    for (const sign of [-1, 1]) {
      triangle([sign * 0.14, -0.294], [0, -0.198], [0, -0.431], 'cream', 0.012);
      triangle([sign * 0.094, -0.294], [0, -0.238], [0, -0.384], 'teal', 0.021);
      rod([sign * 0.26, -0.294, 0], [sign * 0.245, -0.449, 0.03], 0.009, 'red');
      knot(sign * 0.246, -0.443, 0.029, 0.54);
    }
    rod([0, -0.54, 0], [-0.041, -0.667, 0], 0.009, 'red');
    rod([-0.041, -0.667, 0], [0.027, -0.749, 0.023], 0.009, 'red');
    knot(-0.035, -0.661, 0.006, 0.87);
  }
  return g.build();
}

// The oak pin actually enters the wooden jamb. Leave a clear 1.6 m opening.
// A mark on the wood is only meaningful to someone who heard this memory.
function pin(side: number, tally: boolean, length: number) {
  const { part, rod, build } = sculpt();
  rod([0, 0, -0.05], [0, 0, 0.227], 0.028, 'brown');
  rod([0, 0, 0.205], [length * side, 0, 0.205], 0.024, 'bark');
  rod([0, -0.134, 0.19], [0.17 * side, 0, 0.2], 0.018, 'brown');
  rod([0, -0.135, 0.02], [0, -0.135, 0.206], 0.017, 'brown');
  part(new THREE.OctahedronGeometry(0.049), 'yellow', length * side, 0, 0.205, true);
  part(new THREE.CylinderGeometry(0.077, 0.057, 0.037, 8).rotateX(Math.PI / 2), 'brown', 0, 0, 0.036);
  if (tally) {
    rod([-0.078, -0.935, 0.025], [0.048, -0.926, 0.025], 0.011, 'ink');
    rod([-0.073, -0.95, 0.025], [0.044, -0.942, 0.025], 0.008, 'sand');
  }
  return build();
}

export class DoorGifts {
  private mounted = new Map<Companion, Hanger>();
  private next = 0;
  private scene?: CityScene;
  private visiting?: number;
  private count = 0;
  constructor(
    private root: THREE.Group,
    private material: THREE.Material,
  ) {}
  private mesh(parent: THREE.Group | THREE.Mesh, geometry: THREE.BufferGeometry) {
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.layers.set(NO_SHADOW_LAYER);
    parent.add(mesh);
    return mesh;
  }
  private mount(
    w: Companion,
    x: number,
    y: number,
    z: number,
    angle: number,
    side: number,
    index: number,
    count: number,
    tally: boolean,
    mark: string,
  ) {
    const frame = new THREE.Group(),
      pendulum = new THREE.Group();
    frame.name = 'journey:door-' + (w.gift ?? 'tie');
    // A shared house has one rack at each jamb. Two rows, then add a
    // column. Keep even a large resettled family above the threshold.
    const row = index % 2,
      column = Math.floor(index / 2),
      width = Math.ceil(count / 2);
    const scale = Math.min(1, 1.8 / width);
    frame.position.set(x, y + 1.92 - 0.805 * scale * row, z);
    frame.rotation.y = angle;
    if (column === 0) {
      const last = Math.floor((count - 1 - row) / 2);
      this.mesh(frame, pin(side, tally && row === 0, (0.35 + 0.69 * last) * scale));
    }
    const branch = (0.29 + 0.69 * column) * scale * side;
    frame.add(pendulum);
    pendulum.position.set(branch, 0, 0.208);
    pendulum.scale.setScalar(scale);
    this.mesh(pendulum, tag(w));
    let fin: THREE.Mesh | undefined;
    if (w.gift === 'fish') {
      const body = this.mesh(pendulum, carving('guide', w.specimen));
      body.position.y = -0.358;
      body.scale.set(0.54 * side, 0.54, 0.54);
      fin = this.mesh(body, carving('tail', w.specimen));
      fin.position.x = -0.35;
    }
    this.root.add(frame);
    this.mounted.set(w, { frame, pendulum, fin, mark });
  }
  private takeDown(w: Companion, h: Hanger) {
    h.frame.removeFromParent();
    h.frame.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.mounted.delete(w);
  }

  update(scene: CityScene | undefined, book: Journal, p: THREE.Vector3, time: number, human: boolean) {
    const friends = book.friends ?? [];
    const visiting = book.focus === 'friend' && human ? book.visiting : undefined;
    if (scene !== this.scene) {
      this.dispose();
      this.scene = scene;
      this.next = 0;
    }
    if (!scene) return;
    // Nobody is tracked at a distance. Resident identity and residence are
    // checked again on every refresh, including after infection or migration.
    if (time >= this.next || this.visiting !== visiting || this.count !== friends.length) {
      this.next = time + 0.36;
      this.visiting = visiting;
      this.count = friends.length;
      const seen = new Set<Companion>();
      const racks = new Map<
        string,
        { people: Companion[]; x: number; y: number; z: number; side: number; angle: number }
      >();
      for (const [i, w] of friends.entries()) {
        if ((!w.gift && i !== visiting) || w.city !== scene.layout.id) continue;
        const home = scene.doorstep(w),
          q = home?.porch;
        if (!q || !home || (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > 48 ** 2) continue;
        const jamb = q.x + ',' + q.z;
        const rack = racks.get(jamb);
        if (rack) rack.people.push(w);
        else
          racks.set(jamb, {
            people: [w],
            x: q.x,
            y: q.y,
            z: q.z,
            side: q.slot % 2 ? -1 : 1,
            angle: home.angle,
          });
      }
      for (const [jamb, { people, x, y, z, side, angle }] of racks) {
        const tally = people.some((w) => w.kind === 'home' && anecdote(w.face, w.kind) === 1);
        for (const [index, w] of people.entries()) {
          const mark = [jamb, index, people.length, tally, w.gift ?? 'tie'].join('/');
          seen.add(w);
          const h = this.mounted.get(w);
          if (h?.mark === mark) continue;
          if (h) this.takeDown(w, h);
          this.mount(w, x, y, z, angle, side, index, people.length, tally, mark);
        }
      }
      for (const [w, h] of this.mounted) if (!seen.has(w)) this.takeDown(w, h);
    }
    for (const [w, h] of this.mounted) {
      const phase = time * 1.68 + (w.face % 73);
      h.pendulum.rotation.set(
        0.036 * Math.sin(phase * 0.7),
        0.12 * Math.sin(phase),
        0.068 * Math.cos(phase * 1.3),
      );
      if (h.fin) h.fin.rotation.y = 0.32 * Math.sin(phase * 2.2);
    }
  }

  dispose() {
    for (const [w, h] of this.mounted) this.takeDown(w, h);
  }
}
