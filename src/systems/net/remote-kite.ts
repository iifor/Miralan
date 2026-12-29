import { Vector3, type Object3D } from 'three';
import type { KiteMotion } from '@/world/net/kite';
import type { Vec3 } from '@/world/net/protocol';
import { Reel } from '@/world/wind-line';
import type { FlyingLine } from '@/systems/figures/kite-grip';
import type { InkAnimal } from '@/systems/combat/ink-animal';
import { WindKite } from '../wind-kite';

const round = (x: number) => Math.round(x * 1000) / 1000;

export function lineSample(line: FlyingLine, eye: number): KiteMotion {
  const { face, reel: r, yaw, air } = line;
  return [
    face,
    round(Math.atan2(Math.sin(yaw), Math.cos(yaw))),
    round(air.yaw - yaw),
    round(Math.min(64, air.speed)),
    round(Math.min(1e8, r.elapsed)),
    round(r.height),
    round(r.draw),
    r.flying === 'high' ? 2 : r.flying ? 1 : 0,
    round(Math.max(0, Math.min(8, eye))),
  ];
}

/** Decode the pose before the figure is drawn. Use its actual animated
 * palm, spool or snout to solve the line after skinning. No simulation,
 * player camera or notebook is driven from someone else's pose. */
export class RemoteKite {
  readonly sail = new WindKite();
  private readonly anchor = new Vector3();
  private readonly line: FlyingLine = {
    face: 0,
    yaw: 0,
    air: { speed: 0, yaw: 0 },
    reel: new Reel(),
    posed: false,
    palm: new Vector3(),
    spool: new Vector3(),
  };
  constructor(scene: Object3D) {
    scene.add(this.sail.root);
    this.hide();
  }
  pose(sample: KiteMotion, at: Vec3) {
    const [face, yaw, along, speed, age, height, tension, flight, eye] = sample;
    const grip = this.line,
      r = grip.reel;
    this.anchor.set(at[0], at[1] + eye, at[2]);
    grip.posed = false;
    grip.mouth = false;
    grip.face = face;
    grip.yaw = yaw;
    grip.air.yaw = yaw + along;
    grip.air.speed = speed;
    r.elapsed = age;
    r.height = height;
    r.draw = tension;
    r.flying = flight === 2 ? 'high' : flight === 1 ? 'low' : undefined;
    return grip;
  }
  draw(night: boolean, animal?: InkAnimal) {
    if (animal) this.line.mouth = animal.takeLine(this.line.palm);
    this.sail.root.visible = true;
    this.sail.update(this.line, this.anchor, night);
  }
  hide() {
    this.sail.root.visible = false;
  }
  dispose() {
    this.sail.dispose();
  }
}
