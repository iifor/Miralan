import * as T from 'three';
import { NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import type { GameContext } from '@/game/types';
import { foldedBoat, foldedFish } from './dungeon/keepsakes';
import { Craft, tau, type XYZ } from './dungeon/craft';
import { paperDye } from './painted-paper';

type Animate = (t: number) => void;

/** A watermark borrows an image only from a scene the player has witnessed.
 * All three are local to the well and move with the original seal. */
export class EchoWell {
  private image?: { realm: number; tick: Animate };
  private surface = new T.Group();
  private pigment = paperDye('trim');
  constructor(
    parent: T.Object3D,
    private ctx: GameContext,
  ) {
    this.surface.name = 'journey:water-memory';
    this.surface.position.y = 0.426;
    this.surface.visible = false;
    parent.add(this.surface);
  }
  show(realm: number | undefined, t: number, night: boolean) {
    this.surface.visible = realm !== undefined;
    if (realm === undefined) return;
    if (realm !== this.image?.realm) {
      this.surface.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      this.surface.clear();
      const tick = realm === 0 ? this.twins() : realm === 1 ? this.dial() : this.boat();
      const pixel = new T.Color();
      this.surface.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.layers.set(NO_SHADOW_LAYER);
        const colors = o.geometry.getAttribute('color');
        for (let i = 0; i < colors.count; i++) {
          pixel.fromBufferAttribute(colors, i).convertLinearToSRGB();
          colors.setXYZ(i, pixel.r, pixel.g, pixel.b);
        }
      });
      this.image = { realm, tick };
    }
    this.pigment.uniforms.tint!.value.setScalar(night ? 1.68 : 1.07);
    this.image.tick(t);
  }
  private twins(): Animate {
    const pair = [true, false].map((dark) => foldedFish(this.surface, this.pigment, dark));
    return (t) => {
      for (let i = 0; i < pair.length; i++) {
        const { fish, tail } = pair[i]!;
        const a = 0.94 * t + Math.PI * i;
        const radius = 0.405 + 0.061 * Math.sin(2.1 * t + i);
        fish.position.set(radius * Math.cos(a), 0.043 + 0.01 * Math.cos(t + i), radius * Math.sin(a));
        fish.rotation.set(0.07 * Math.sin(2 * a), -a + 0.14 * Math.sin(4 * a), 0.16 * Math.cos(t * 2 + i));
        fish.scale.setScalar(0.46);
        tail.rotation.y = 0.43 * Math.sin(6.7 * t + 2 * i);
      }
    };
  }
  private dial(): Animate {
    const m = new Craft();
    const point = (r: number, a: number, y = 0.014): XYZ => [Math.sin(a) * r, y, Math.cos(a) * r];
    // Twelve double hours, each divided into five strokes. Noon points north.
    for (let i = 0; i < 60; i++) {
      const a = (i * tau) / 60;
      const major = i % 5 === 0;
      m.rod(
        major ? 0xffc66a : 0xbe7739,
        point(major ? 0.46 : 0.548, a),
        point(0.612, a),
        major ? 0.018 : 0.009,
        major ? 0.011 : 0.006,
        4,
      );
    }
    m.shape(new T.TorusGeometry(0.654, 0.009, 4, 64), 0xffcc7a, 0, 0.01, 0, Math.PI / 2);
    m.mount(this.surface, this.pigment);
    m.triangle(0xffc35c, [-0.045, 0.023, 0], [0.045, 0.023, 0], [0, 0.023, 0.568]);
    m.shape(new T.OctahedronGeometry(0.047), 0xfff2bd, 0, 0.037, 0.528);
    m.shape(new T.TorusGeometry(0.088, 0.012, 5, 26), 0xf1d79b, 0, 0.038, 0, Math.PI / 2);
    const hand = m.mount(this.surface, this.pigment);
    return () => {
      const { hour } = calendarAt(calendarClock(this.ctx.state, !!this.ctx.net));
      hand.rotation.y = (hour * tau) / 24;
    };
  }
  private boat(): Animate {
    const boat = foldedBoat(this.surface, this.pigment);
    boat.scale.setScalar(0.58);
    return (t) => {
      boat.position.set(
        0.141 * Math.sin(0.81 * t),
        0.013 + 0.009 * Math.cos(t * 2.74),
        0.072 * Math.cos(t * 1.07),
      );
      boat.rotation.set(
        0.041 * Math.cos(t * 1.45),
        0.81 + 0.44 * Math.sin(0.52 * t),
        0.079 * Math.sin(t * 1.91),
      );
    };
  }
  // The parent disposes all remaining child geometries with the village signs.
  dispose() {
    this.pigment.dispose();
  }
}
