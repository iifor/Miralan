// Ink wells in loaded chunks. Guards belong to WildMonsterCamps. Defeating them opens
// the well to purification from the bank. A player in the pool can join 玄墨 instead.
import * as THREE from 'three';
import { TUNING } from '@/content/tuning';
import { MAX_WELLS, shared } from '@/engine/render/ink-material';
import type { GameContext } from '@/game/types';
import { wildMonsterBack } from '@/world/state';
import type { WildChunk } from '@/world/wilderness/chunk';
import {
  type InkWell,
  inkWellInChunk,
  inkWellsNearSteps,
  cachedInkWellsNear,
  wellGuards,
  inWellPool,
  wellSeeping,
} from '@/world/wilderness/ink-wells';
import { chunkMinglanInfluence } from '@/world/wilderness/wild-monsters';
import { WellGarrison } from './well-garrison';
import { BLOOMS, buildWell, type SpringLook as Look } from './spring-bank';
import { LandmarkBeacon } from '@/systems/landmark-beacon';
import { strongholdThreats } from '@/systems/combat/stronghold-threats';
import { defenceLabel } from '@/world/stronghold-status';
import { worded } from '@/world/wording';


interface Shown {
  readonly beacon: LandmarkBeacon;
  readonly well: InkWell;
  readonly mesh: THREE.Mesh;
  look: Look;
  garrison?: WellGarrison;
}

export class WildInkWells {
  private readonly shown = new Map<string, Shown>();
  private readonly release: () => void;
  private checkT = 0;
  private survey: Generator<void, InkWell[]> | null = null;
  private surveyNeeded = false;
  private surveyX = 0;
  private surveyZ = 0;

  constructor(
    private readonly ctx: GameContext,
    private readonly material: THREE.Material,
    private readonly root: THREE.Object3D,
  ) {
    // a well someone (here or elsewhere) cleansed runs clear at once
    this.release = ctx.events.on('patch:applied', ({ patch }) => {
      if (patch.kind === 'cleanse') this.refresh();
    });
  }

  /** How the land around a well is now. */
  private minglanInfluence(well: InkWell): number {
    return chunkMinglanInfluence(this.ctx.wilderness, well.cx, well.cz, (c) => this.ctx.cities.progress(c));
  }

  private lookOf(well: InkWell): Look {
    if (this.ctx.state.cleansed.has(well.id)) return 'clear';
    return wellSeeping(this.minglanInfluence(well)) ? 'seeping' : 'dry';
  }

  /** Guards still standing over a well. */
  private standing(well: InkWell): number {
    return wellGuards(this.ctx.wilderness, well, this.minglanInfluence(well)).filter((g) =>
      wildMonsterBack(this.ctx.state, g.id),
    ).length;
  }

  /** Show a loaded chunk's well, if it has one. Returns a function that removes it again. */
  add(chunk: Pick<WildChunk, 'cx' | 'cz'>): () => void {
    const well = inkWellInChunk(this.ctx.wilderness, chunk.cx, chunk.cz);
    if (!well) return () => {};
    const look = this.lookOf(well);
    const mesh = new THREE.Mesh(buildWell(well, look, this.ctx.wilderness.heightAt), this.material);
    mesh.position.copy(well);
    mesh.name = `ink-well:${well.id}`;
    const beacon = new LandmarkBeacon();
    beacon.root.position.set(well.x, well.y, well.z);
    beacon.setInk(true);
    beacon.root.visible = look === 'seeping';
    this.root.add(beacon.root);
    this.root.add(mesh);
    this.shown.set(well.id, { well, mesh, look, beacon });
    const site = {
      availableToObserver: true,
      scene: 'wild',
      pos: new THREE.Vector3(well.x, well.y + 0.5, well.z),
      radius: TUNING.combat.wells.reach,
    };
    // These are distinct targets. Crossing the rim during a hold must
    // cancel the choice, never spend it on the opposite action.
    const atHeart = () => {
      const p = this.ctx.player.position;
      return !this.ctx.state.infectedAt && inWellPool(well, p.x, p.y, p.z) &&
        !this.ctx.state.heldWells.has(well.id) && this.lookOf(well) === 'seeping';
    };
    const canEnter = () => {
      const p = this.ctx.player;
      return atHeart() && this.ctx.combat.alive && !p.flying && p.grounded &&
        !p.gliding && !p.resting && !p.gettingUp && !p.pilotBoat && !this.ctx.arena?.inside;
    };
    const off = this.ctx.interactions.add({
      ...site,
      label: () => atHeart() ? null : this.label(well),
      activate: () => { if (!atHeart()) this.cleanse(well); },
    });
    let progress = 0;
    const offHeart = this.ctx.interactions.add({
      ...site,
      holdSeconds: 1.5,
      label: () => atHeart() ? '长按 E 接受泉墨，归入玄墨' +
        (progress ? ' · ' + Math.floor(100 * progress) + '%' : '（1.5 秒）') : null,
      canHold: canEnter,
      onHold: value => { progress = value; },
      activate: () => {
        if (!canEnter()) return;
        const result = this.ctx.apply({ kind: 'enterInkWell', well: well.id });
        this.ctx.events.emit('toast', { text: result.ok ? '泉墨漫过身体，你与墨脉相连 · 已归入玄墨' : result.reason });
      },
    });
    this.updateShader();
    return () => {
      off();
      offHeart();
      beacon.dispose();
      this.shown.get(well.id)?.garrison?.dispose();
      mesh.geometry.dispose();
      mesh.removeFromParent();
      this.shown.delete(well.id);
      this.updateShader();
    };
  }

  /** HUD queries only loaded wells; never performs a new terrain survey. */
  nearby(onlySeeping = true): InkWell | null {
    const p = this.ctx.player.position;
    let best: InkWell | null = null, distance = 30;
    for (const { well, look } of this.shown.values()) {
      if (onlySeeping && (look !== 'seeping' || this.ctx.state.heldWells.has(well.id))) continue;
      const d = Math.hypot(well.x - p.x, well.z - p.z);
      if (d < distance) { best = well; distance = d; }
    }
    return best;
  }

  private guardLabel(well: InkWell): string {
    return defenceLabel('墨泉', strongholdThreats(this.ctx, this.ctx.scenes.active.physics, well, true));
  }

  private label(well: InkWell): string {
    const look = this.lookOf(well);
    if (this.ctx.state.heldWells.has(well.id)) return worded(this.ctx.state, {
      villager: '村里人守着这口墨泉',
      ink: '这口墨泉被人围着，回应传不过来',
      traveller: '墨泉 · 岸边站着明澜人',
    });
    if (look === 'seeping' && this.ctx.state.infectedAt) return this.guardLabel(well);
    if (look === 'clear') return worded(this.ctx.state, {
      villager: '清泉 · 已净化',
      ink: '这口泉不再回应',
      traveller: '泉水是清的，岸边开着花',
    });
    if (look === 'dry') return '干涸的墨泉';
    if (this.ctx.state.observing) return '走进泉心，长按 E 可归入玄墨';
    const n = this.standing(well);
    const W = TUNING.combat.wells;
    return n ? `墨泉 · 还有 ${n} 只墨怪守着` : `E 在岸边净化墨泉（墨 +${W.ink}）`;
  }

  private cleanse(well: InkWell): void {
    if (this.ctx.state.infectedAt) return;
    if (this.lookOf(well) !== 'seeping') return;
    if (this.ctx.player.flying || !this.ctx.combat.alive || this.ctx.arena?.inside) return;
    const p = this.ctx.player.position;
    if (this.ctx.state.heldWells.has(well.id) || inWellPool(well, p.x, p.y, p.z)) return;
    if (this.ctx.state.observing) return;
    const r = this.ctx.apply({ kind: 'cleanse', well: well.id });
    if (!r.ok) {
      this.ctx.events.emit('toast', { text: r.reason });
      return;
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      this.ctx.events.emit('well:bloom', {
        at: { x: well.x + Math.cos(a) * 2.5, y: well.y + 0.6, z: well.z + Math.sin(a) * 2.5 },
        color: BLOOMS[k % BLOOMS.length]!,
      });
    }
    this.ctx.events.emit('toast', { text: '墨泉已净化', seconds: 5 });
  }

  /** Rebuild wells after purification or a change of village control. */
  private refresh(): void {
    for (const s of this.shown.values()) {
      const look = this.lookOf(s.well);
      if (look === s.look) continue;
      s.look = look;
      s.beacon.root.visible = look === 'seeping';
      s.mesh.geometry.dispose();
      s.mesh.geometry = buildWell(s.well, look, this.ctx.wilderness.heightAt);
    }
    this.updateShader();
  }

  /** Tell the drain shader where the cleansed wells near the player are. */
  private updateShader(): void {
    this.surveyNeeded = true;
    this.writeShader();
  }

  private writeShader(): void {
    const p = this.ctx.player.position;
    const clear = cachedInkWellsNear(this.ctx.wilderness, p.x, p.z, 500, this.ctx.state.cleansed)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
      .slice(0, MAX_WELLS);
    clear.forEach((w, i) => shared.uWells.value[i]!.set(w.x, w.z, TUNING.combat.wells.bloom, 0));
    shared.uWellCount.value = clear.length;
  }

  /** Saved colour must be ready before leaving the initial loading screen. */
  *prepare(at: THREE.Vector3Like): Generator<void, void> {
    yield* inkWellsNearSteps(this.ctx.wilderness, at.x, at.z, 500, this.ctx.state.cleansed);
    this.writeShader();
  }

  private advanceSurvey(): void {
    const p = this.ctx.player.position;
    if (this.survey && Math.hypot(p.x - this.surveyX, p.z - this.surveyZ) > 250) {
      this.survey.return([]);
      this.survey = null;
      this.surveyNeeded = true;
    }
    if (!this.survey && this.surveyNeeded) {
      this.surveyNeeded = false;
      this.surveyX = p.x;
      this.surveyZ = p.z;
      this.survey = inkWellsNearSteps(this.ctx.wilderness, p.x, p.z, 500, this.ctx.state.cleansed);
    }
    const until = performance.now() + 2;
    while (this.survey) {
      if (this.survey.next().done) {
        this.survey = null;
        this.writeShader();
      }
      if (performance.now() >= until) break;
    }
  }

  update(dt: number): void {
    this.advanceSurvey();
    const player = this.ctx.player.position;
    for (const s of this.shown.values()) {
      const nearby = Math.hypot(player.x - s.well.x, player.z - s.well.z) < 100;
      s.beacon.root.visible = s.look === 'seeping';
      if (nearby && this.ctx.state.heldWells.has(s.well.id)) {
        s.garrison ??= new WellGarrison(this.ctx, this.root, s.well);
        s.garrison.update(dt);
      } else if (s.garrison) {
        s.garrison.dispose();
        s.garrison = undefined;
      }
    }
    this.checkT -= dt;
    if (this.checkT > 0) return;
    this.checkT = 1;
    this.refresh();
    // the first time one comes into view, say what it is
    const p = this.ctx.player.position;
    for (const s of this.shown.values())
      if (!this.ctx.state.heldWells.has(s.well.id) && s.look === 'seeping' && Math.hypot(s.well.x - p.x, s.well.z - p.z) < 30)
        this.ctx.events.emit('toast', {
          text: this.ctx.state.infectedAt
            ? this.guardLabel(s.well)
            : this.ctx.state.observing
              ? '墨泉边露出一截石鱼。走进泉心长按 E 可归入玄墨。'
              : '打退守泉的墨怪后，在岸边按 E 净化。泉心长按 E 会归入玄墨。',
          seconds: 7,
          once: this.ctx.state.infectedAt ? 'ink-well:defend' : 'ink-well:visitor',
        });
  }

  dispose(): void {
    this.survey?.return([]);
    this.survey = null;
    this.surveyNeeded = false;
    this.release();
    for (const s of this.shown.values()) {
      s.mesh.geometry.dispose();
      s.garrison?.dispose();
      s.beacon.dispose();
      s.mesh.removeFromParent();
    }
    this.shown.clear();
    shared.uWellCount.value = 0;
  }
}
