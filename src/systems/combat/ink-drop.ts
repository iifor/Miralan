// The ink dropped on death: a puddle with a red flag where the player fell, shown while they
// are in that scene. Walking into it picks the ink back up (a `recover` patch).
import * as THREE from 'three';
import { color } from '@/content/palette';
import { TUNING } from '@/content/tuning';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';
import { splatGeometry } from '@/engine/render/soft-shapes';
import { makeInkMaterial } from '@/engine/render/ink-material';
import { WindFlags } from '@/engine/render/wind-flags';
import { type GameContext, type System, sceneKey } from '@/game/types';

export class InkDropSystem implements System {
  readonly id = 'ink-drop';
  private readonly marker: THREE.Mesh;
  private readonly flags: WindFlags;
  private readonly material = makeInkMaterial();

  constructor(private readonly ctx: GameContext) {
    const g = new GeometryBuilder();
    const always = {
      px: ALWAYS_COLOR,
      nx: ALWAYS_COLOR,
      pz: ALWAYS_COLOR,
      nz: ALWAYS_COLOR,
      py: ALWAYS_COLOR,
    };
    const solid = (c: number) => ({ px: c, nx: c, pz: c, nz: c, py: c });
    g.meshSmooth(
      splatGeometry(7, 0.05),
      new THREE.Matrix4().makeScale(1.4, 1, 1.4).setPosition(0, 0.03, 0),
      color('charcoal'),
      ALWAYS_COLOR,
    );
    g.box({ x: -0.06, y: 0, z: -0.06 }, { x: 0.06, y: 3.2, z: 0.06 }, solid(color('brown')), always);
    // The gold point and bindings are visible even from the narrow side
    // of the pennant. Its fold and seal match the bookmark in the journal.
    const tip = new THREE.OctahedronGeometry(1);
    g.mesh(
      tip,
      new THREE.Matrix4().makeScale(0.14, 0.23, 0.14).setPosition(0, 3.31, 0),
      color('yellow'),
      ALWAYS_COLOR,
    );
    tip.dispose();
    for (const y of [2.12, 3.08]) {
      g.box({ x: -0.085, y, z: -0.085 }, { x: 0.085, y: y + 0.08, z: 0.085 }, solid(color('yellow')), always);
    }
    this.marker = new THREE.Mesh(g.build(), this.material);
    this.flags = new WindFlags(this.marker, ctx.wilderness.seed);
    this.flags.add({
      x: 0,
      y: 3.1,
      z: 0,
      width: 1.34,
      height: 0.94,
      color: color('red'),
      pennant: { seal: color('yellow') },
      phase: 1.3,
      surface: ALWAYS_COLOR,
    });
    this.marker.visible = false;
    ctx.renderer.scene.add(this.marker);
  }

  update(dt: number): void {
    const drop = this.ctx.state.drop;
    const here =
      drop && this.ctx.combat.alive && sceneKey(drop.scene) === sceneKey(this.ctx.scenes.active.ref);
    // Choosing Enter then Y must have the same cost as withdrawing directly.
    // Leave the bag at the site for the entire retreat window.
    this.marker.visible = !!here && drop.ink > 0 && !this.ctx.combat.retreat;
    if (!here || !drop || this.ctx.combat.retreat) return;
    this.marker.position.set(drop.x, drop.y, drop.z);
    const camera = this.ctx.renderer.camera;
    this.flags.update(dt, camera.position, camera.zoom);
    const p = this.ctx.player.position;
    if (Math.hypot(p.x - drop.x, p.z - drop.z) > TUNING.combat.dropPickupRadius || Math.abs(p.y - drop.y) > 3)
      return;
    const ink = drop.ink;
    if (this.ctx.apply({ kind: 'recover' }).ok && ink > 0)
      this.ctx.events.emit('toast', { text: `捡回了 ${ink} 墨`, defeat: 'followup' });
  }

  dispose(): void {
    this.flags.dispose();
    this.marker.geometry.dispose();
    this.material.dispose();
    this.marker.removeFromParent();
  }
}
