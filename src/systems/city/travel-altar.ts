import * as THREE from 'three';
import { color } from '@/content/palette';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';
import { makeInkMaterial } from '@/engine/render/ink-material';
import { disposeTree } from '@/engine/resources';
import type { GameContext } from '@/game/types';
import { ALTAR_RADIUS, ALTAR_SURFACE, atTravelAltar, travelAltar, type AltarSite } from '@/world/city/travel-altar';
import type { CityLayout } from '@/world/city/layout';
import { cityGroup } from './build-city';
import { AltarVisuals, altarPosts } from './altar-visuals';
import type { PhysicsWorld } from '@/engine/physics/world';
import { ALTAR_REPAIR_SECONDS, liberation } from '@/world/city/liberation';
import { infectionCount, inkLevel, INFECTION_RADIUS, QUIET_ALTAR_SECONDS } from '@/world/infection';
import { readingAltar } from '@/systems/combat/ink-front';
import { LandmarkBeacon } from '@/systems/landmark-beacon';
import { hasGrandGate } from '@/world/planet/continent-gates';
import { strongholdThreats } from '@/systems/combat/stronghold-threats';
import { defenceLabel } from '@/world/stronghold-status';

export function canChangeFactionAtAltar(ctx: GameContext, city: string, altar: AltarSite): boolean {
  const { player, combat, scenes, arena } = ctx;
  const ref = scenes.active.ref;
  return ref.kind === 'city' && ref.id === city && combat.alive && !arena?.inside && !arena?.leaving &&
    player.grounded && !player.flying && !player.gliding && !player.resting && !player.gettingUp &&
    player.waterMode !== 'swimming' && atTravelAltar(altar, player.position);
}

/** Both factions share a walkable plinth and the same three post colliders. */
export class TravelAltar {
  readonly root = new THREE.Group();
  private readonly beacon = new LandmarkBeacon();
  private readonly release: (() => void)[] = [];
  private readonly visuals: AltarVisuals;
  private charge = 0;
  private repair = 0;
  private baptism = 0;
  private vigil = 0;
  private disturbedUntil = 0;
  private occupied?: boolean;

  constructor(
    private readonly ctx: GameContext,
    private readonly layout: CityLayout,
    physics: PhysicsWorld,
    parent: THREE.Object3D,
  ) {
    const at = travelAltar(layout)!;
    this.root.name = 'travel-altar';
    this.root.position.set(at.x, at.y, at.z);
    this.root.add(this.beacon.root);
    const material = makeInkMaterial();
    const g = new GeometryBuilder();
    const m = new THREE.Matrix4();
    const mesh = (geometry: THREE.BufferGeometry, x: number, y: number, z: number, tint: number) => {
      g.meshSmooth(geometry, m.makeTranslation(x, y, z), tint, ALWAYS_COLOR);
      geometry.dispose();
    };
    // Low concentric steps meet sloping paving without a single tall collision ledge.
    for (let tier = 3; tier >= 0; tier--) {
      const radius = ALTAR_RADIUS + tier * 0.25;
      const top = 0.11 - tier * 0.25;
      mesh(new THREE.CylinderGeometry(radius, radius + 0.04, 0.26, 32), 0, top - 0.13, 0, color('rock'));
      for (let i = -4; i <= 4; i++) {
        const z = (i * radius) / 5;
        const halfZ = radius / 10;
        const halfX = Math.sqrt(radius ** 2 - (Math.abs(z) + halfZ) ** 2);
        physics.addBox(
          cityGroup(layout.id),
          { x: at.x - halfX, y: at.y + top - 0.3, z: at.z + z - halfZ },
          { x: at.x + halfX, y: at.y + top, z: at.z + z + halfZ },
        );
      }
    }
    mesh(new THREE.CylinderGeometry(2.12, 2.22, 0.12, 32), 0, 0.15, 0, color('stone'));
    // Boxes stay inside the round plinth; every route onto it is a small step.
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.6;
      const half = Math.sqrt(ALTAR_RADIUS ** 2 - (Math.abs(z) + 0.3) ** 2);
      physics.addBox(
        cityGroup(layout.id),
        { x: at.x - half, y: at.y - 0.5, z: at.z + z - 0.3 },
        { x: at.x + half, y: at.y + 0.21, z: at.z + z + 0.3 },
      );
    }
    for (const { x, z, h } of altarPosts(at.yaw)) {
      physics.addBox(
        cityGroup(layout.id),
        { x: at.x + x - 0.34, y: at.y - 0.5, z: at.z + z - 0.34 },
        { x: at.x + x + 0.34, y: at.y + h + 0.15, z: at.z + z + 0.34 },
      );
    }
    this.root.add(new THREE.Mesh(g.build(), material));
    this.visuals = new AltarVisuals(this.root, at.yaw, material, ctx.player.eye);
    if (hasGrandGate(ctx.wilderness, layout.id, layout.chunks)) {
      // Grand cities house an inter-continent teleport gate with 4 standing monolith pillars & a taller beacon.
      this.beacon.root.scale.set(1.35, 1.5, 1.35);
      const monoliths = new GeometryBuilder();
      const shaft = new THREE.BoxGeometry(0.62, 3.6, 0.62);
      const cap = new THREE.BoxGeometry(0.76, 0.32, 0.76);
      const slate = color('charcoal');
      const gold = color('yellow');
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const px = Math.cos(a) * 3.15;
        const pz = Math.sin(a) * 3.15;
        monoliths.mesh(shaft, new THREE.Matrix4().makeRotationY(-a).setPosition(px, 1.8, pz), slate);
        monoliths.mesh(cap, new THREE.Matrix4().makeRotationY(-a).setPosition(px, 3.72, pz), gold);
      }
      shaft.dispose();
      cap.dispose();
      const pillarsMesh = new THREE.Mesh(monoliths.build(), material);
      pillarsMesh.castShadow = true;
      pillarsMesh.receiveShadow = true;
      this.root.add(pillarsMesh);
    }
    parent.add(this.root);
    const action = ctx.scenes.travelAction(layout.id, 'E');
    const recovered = () => {
      const saved = ctx.state.cities.get(layout.id);
      return !!(saved?.completed || saved?.peaceful);
    };
    const progress = () => {
      const saved = ctx.state.cities.get(layout.id);
      return saved ? liberation(layout, saved) : null;
    };
    const offersBaptism = () => (ctx.state.observing || ctx.combat.infected === true) && recovered();
    const baptismSeconds = () => 3 * inkLevel(ctx.state.infectedAt?.kills);
    const canBaptize = () => offersBaptism() && ctx.combat.alive && ctx.player.grounded &&
      !ctx.player.flying && !ctx.player.gliding && !ctx.player.resting && !ctx.player.gettingUp &&
      ctx.player.waterMode !== 'swimming';
    const altarPosition = new THREE.Vector3(at.x, at.y + ALTAR_SURFACE, at.z);
    const needsBaptism = () => ctx.state.observing || !!ctx.state.infectedAt === recovered();
    const contested = () => ctx.net?.contestedByPeer?.(at) ||
      strongholdThreats(ctx, physics, at, true, INFECTION_RADIUS).count > 0;
    const canWait = () => !!ctx.state.infectedAt && !ctx.state.observing && recovered() &&
      canChangeFactionAtAltar(ctx, layout.id, at) && !ctx.player.dashing &&
      this.disturbedUntil <= ctx.state.clock && !readingAltar.get(ctx)?.(layout.id) &&
      !contested();
    const vigil = {
      label: () => !canWait() ? null : this.vigil
        ? 'T · 静守接脉　' + Math.min(QUIET_ALTAR_SECONDS, Math.floor(this.vigil * QUIET_ALTAR_SECONDS)) + ' / ' + QUIET_ALTAR_SECONDS + ' 秒　松开中止'
        : '长按 T 静守接脉（' + QUIET_ALTAR_SECONDS + ' 秒）',
      holdSeconds: QUIET_ALTAR_SECONDS,
      canHold: canWait,
      onHold: (amount: number) => {
        if (!amount && this.vigil > 0.06 && this.vigil < 1 && recovered() && ctx.combat.alive &&
            contested())
          ctx.events.emit('toast', { text: '有脚步声靠近，静守中断' });
        this.vigil = amount;
      },
      activate: () => {
        if (!canWait()) return;
        const result = ctx.apply({ kind: 'captureVillage', quiet: true, city: layout.id });
        if (!result.ok) ctx.events.emit('toast', { text: result.reason });
      },
    };
    const changeFaction = {
      label: () => needsBaptism() && canChangeFactionAtAltar(ctx, layout.id, at)
        ? recovered() ? 'F · 查看明澜洗礼' : 'F · 查看玄墨洗礼' : null,
      activate: () => {
        if (needsBaptism() && canChangeFactionAtAltar(ctx, layout.id, at)) ctx.events.emit('faction:altar', { city: layout.id });
      },
    };
    this.release.push(
      ctx.events.on('ink:attack', e => {
        if (!e.remote) this.disturbedUntil = ctx.state.clock + 0.65;
      }),
      ctx.interactions.add({
        scene: `city:${layout.id}`,
        pos: altarPosition,
        radius: ALTAR_RADIUS,
        availableToObserver: true,
        alt: changeFaction,
        talk: vigil,
        get holdSeconds() { return baptismSeconds(); },
        label: () => offersBaptism()
          ? `${ctx.state.infectedAt ? '明澜祭坛 · ' : ''}长按 E 接受洗礼（${baptismSeconds()} 秒）${this.baptism > 0 ? ` · ${Math.floor(this.baptism * 100)}%` : ''}` +
            (ctx.state.infectedAt && (ctx.state.infectedAt.kills || infectionCount(ctx.state.infectedAt)) ? '\n转投明澜会清除进化与同化' : '')
          : null,
        canHold: canBaptize,
        onHold: (value) => { this.baptism = value; },
        activate: () => {
          if (canBaptize() && ctx.apply({ kind: 'baptize', city: layout.id }).ok)
            ctx.events.emit('toast', { text: '洗礼完成，你已加入明澜' });
        },
      }),
      ctx.interactions.add({
        scene: `city:${layout.id}`,
        pos: altarPosition,
        radius: 2.7,
        availableToObserver: true,
        alt: changeFaction,
        get holdSeconds() {
          return recovered() || ctx.state.infectedAt ? (action.holdSeconds ?? 2) : ALTAR_REPAIR_SECONDS;
        },
        label: () => {
          if (offersBaptism()) return null;
          if (ctx.state.observing) return recovered() ? '村庄祭坛' : '村庄墨池';
          if (recovered() || ctx.state.infectedAt) {
            const threat = strongholdThreats(ctx, physics, at, !!ctx.state.infectedAt);
            const route = action.label();
            const site = recovered() ? '祭坛' : '墨池';
            const label = route && !threat.count ? (recovered() ? '祭坛安稳' : '墨池仍有回应') : defenceLabel(site, threat);
            return route ? (threat.count ? label + '\n' + route : route) : label;
          }
          const p = progress();
          if (!p?.unlocked)
            return `祭坛沉在墨池里 · 先打退全村 50% 的墨怪（${p?.defeated ?? 0}/${p?.required ?? 0}）`;
          if (!p.captured) return `打退守坛的墨怪 · 还剩 ${p.remaining} 只`;
          if (ctx.net?.restoring?.(layout.id)) return '等待祭坛回应…';
          return `长按 E 修好祭坛 · 让村里人回家${this.repair > 0 ? ` · ${Math.floor(this.repair * 100)}%` : ''}`;
        },
        canHold: () =>
          !ctx.state.observing && (recovered() || !!ctx.state.infectedAt
            ? !!action.label() && (action.canHold?.() ?? true)
            : !!(
                progress()?.captured &&
                !ctx.net?.restoring?.(layout.id) &&
                progress()?.unlocked &&
                ctx.combat.alive &&
                !ctx.combat.infected &&
                ctx.player.grounded &&
                !ctx.player.flying &&
                !ctx.player.gliding &&
                !ctx.player.resting &&
                !ctx.player.gettingUp &&
                ctx.player.waterMode !== 'swimming'
              )),
        onHold: (value) => {
          if (recovered() || ctx.state.infectedAt) {
            this.repair = 0;
            action.onHold?.(value);
          } else this.repair = value;
        },
        activate: () => {
          if (recovered() || ctx.state.infectedAt) action.activate();
          else {
            const result = ctx.apply({ kind: 'restoreAltar', city: layout.id });
            if (!result.ok) ctx.events.emit('toast', { text: result.reason });
            this.repair = 0;
          }
        },
      }),
    );
    this.release.push(
      ctx.events.on('travel:charge', (e) => {
        if (e.from === layout.id) this.charge = e.progress;
      }),
    );
    this.syncControl();
  }

  /** Also called for streamed towns when ownership changes outside the active scene. */
  syncControl(): void {
    const saved = this.ctx.state.cities.get(this.layout.id);
    const occupied = !!saved && !saved.completed && !saved.peaceful;
    if (occupied === this.occupied) return;
    this.occupied = occupied;
    this.beacon.setInk(occupied);
    this.visuals.setInk(occupied);
  }

  update(dt: number): void {
    this.syncControl();
    // Lift the floating stone above an arriving player's head, including
    // when the very first frame after a crossing is at the plinth's centre.
    const p = this.ctx.player.position, at = this.root.position;
    const distance = Math.hypot(p.x - at.x, p.z - at.z);
    this.beacon.approach(Math.hypot(distance, p.y - at.y - ALTAR_SURFACE));
    const lift = 1 - THREE.MathUtils.smoothstep(distance, 1, 4);
    this.beacon.root.position.y = lift * (this.beacon.root.scale.y > 1 ? 0.85 : 1.45);
    this.visuals.update(dt, Math.max(this.charge, this.repair, this.baptism, this.vigil), this.vigil);
  }

  dispose(): void {
    this.beacon.dispose();
    for (const off of this.release) off();
    disposeTree(this.root);
  }
}
