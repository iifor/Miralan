import { Vector3 } from 'three';
import type { GameContext } from '@/game/types';
import { makeBody, type PhysicsWorld } from '@/engine/physics/world';
import { TUNING } from '@/content/tuning';
import { RealmAtlas, type RealmSite } from '@/world/wilderness/realm-sites';
import type { WildChunk } from '@/world/wilderness/chunk';
import { WATER_LEVEL } from '@/world/wilderness/generator';
import { knowsRealm } from '@/world/journey';
import { chartAt } from '@/world/planet/surface';
import type { Point } from '@/world/objectives';

export const GATE_REACH = TUNING.interaction.radius;
type Marker = { site: RealmSite; pos: Vector3 };

// Resolve against the loaded chunk, including bridges, trees, fences and farm
// buildings. The guide uses this exact position as soon as it becomes available.
export function landingFor(
  site: RealmSite,
  chunk: Pick<WildChunk, 'x0' | 'z0' | 'springs' | 'farmstead'>,
  physics: PhysicsWorld,
  well?: { x: number; z: number } | null,
  slab?: Point,
) {
  const ground = physics.ground;
  const half = TUNING.world.chunkSize / 2;
  if (!ground) return;
  const probe = makeBody(new Vector3(), 1.85, 3.65);
  const foot = makeBody(new Vector3(), TUNING.player.halfWidth, TUNING.player.height);
  for (const radius of [0, 3, 6, 9, 12]) {
    const count = radius === 0 ? 1 : radius * 4;
    for (let j = 0; j < count; j++) {
      const a = (j * Math.PI * 2) / count;
      const x = site.x + radius * Math.sin(a),
        z = site.z + radius * Math.cos(a);
      if (Math.abs(x - chunk.x0 - half) > half - 3 || Math.abs(z - chunk.z0 - half) > half - 3) continue;
      if (well && Math.hypot(well.x - x, well.z - z) < 7) continue;
      // Give the rubbing its own approach, clear of both feet of the arch.
      if (slab && Math.hypot(slab.x-x, slab.z-z)<4.2) continue;
      if (chunk.springs.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 3)) continue;
      const farm = chunk.farmstead;
      if (farm && Math.abs(x - farm.x) < farm.hw + 3 && Math.abs(z - farm.z) < farm.hd + 3) continue;
      const y = ground(x, z);
      if (y <= WATER_LEVEL + 0.33) continue;
      probe.pos.set(x, y + 0.05, z);
      if (physics.overlapsBody(probe)) continue;
      if (Math.abs(ground(x - 1.68, z) - y) > 0.59 || Math.abs(ground(x + 1.68, z) - y) > 0.59) continue;
      for (const s of [1, -1]) {
        const h = ground(x, z + 2 * s);
        if (h <= WATER_LEVEL + 0.21 || Math.abs(h - y) > 0.62) continue;
        foot.pos.set(x, h + 0.01, z + 2 * s);
        if (!physics.overlapsBody(foot)) return new Vector3(x, y, z);
      }
    }
  }
}

export class RealmTrail {
  readonly atlas: RealmAtlas;
  private readonly shown = new Map<string, Marker>();
  private readonly blocked = new Set<string>();
  private search?: Generator<void, RealmSite[]>;
  private options: RealmSite[] = [];
  private origin?: Vector3;
  private choice = -1;
  private requested?: number;
  private askKey: 'E' | 'F' = 'E';
  private readonly bar = document.createElement('div');
  private readonly needle: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly legend: HTMLElement;
  private notified?: string;
  private previous = '';
  /** Next walkable bend, supplied by the same street guide as a personal pin. */
  route?: {point: Point; metres: number; via?: string};
  /** A short detour borrows the guidance space, never the chosen destination. */
  detour = false;
  constructor(
    private readonly ctx: GameContext,
    private readonly names: readonly { name: string }[],
    private readonly hud: HTMLElement,
  ) {
    this.atlas = new RealmAtlas(ctx.wilderness);
    this.bar.className = 'realm-trail';
    this.bar.hidden = true;
    this.bar.innerHTML =
      '<i aria-hidden="true">↑</i><div><strong></strong><small></small></div><kbd>H 取消</kbd>';
    this.needle = this.bar.querySelector('i')!;
    this.caption = this.bar.querySelector('strong')!;
    this.legend = this.bar.querySelector('small')!;
    hud.after(this.bar);
  }
  get target() {
    return this.options[this.choice];
  }
  get destination(): Point | undefined {
    const site = this.target;
    return site && (this.shown.get(site.id)?.pos ?? site);
  }
  register(site: RealmSite, pos: Vector3) {
    this.blocked.delete(site.id);
    this.shown.set(site.id, { site, pos });
    return () => {
      this.shown.delete(site.id);
    };
  }
  unavailable(site: RealmSite) {
    this.blocked.add(site.id);
    if (this.target?.id === site.id && this.origin) {
      const well = this.origin;
      this.cancel();
      this.ask(well, this.askKey, true);
    }
  }
  hasEntrance(ruin: string) {
    for (const { site } of this.shown.values()) if (site.ruinId === ruin) return true;
    return false;
  }
  private sameWell(pos: Vector3) {
    return this.origin?.equals(pos);
  }
  /** Only the well the player consulted can point to their chosen trail. */
  bearingAt(pos: Vector3) {
    if (!this.sameWell(pos)) return;
    const site = this.destination;
    if (!site) return;
    const offset = this.ctx.wilderness.planet?.offset(pos, site);
    const dx = offset?.x ?? site.x - pos.x;
    const dz = offset?.z ?? site.z - pos.z;
    if (dx || dz) return Math.atan2(-dz, dx);
  }
  label(pos: Vector3, key: 'E' | 'F' = 'E') {
    if (!this.sameWell(pos)) return key + ' · 听井寻境';
    if (this.search) return '正在聆听井中回声…';
    return key + (this.options.length > 1 ? ' · 换一条墨境线索' : ' · 再听井中回声');
  }
  ask(pos: Vector3, key: 'E' | 'F' = 'E', reroute = false, requested?: number) {
    this.askKey = key;
    if (!reroute && !(this.search && this.sameWell(pos) && requested === undefined))
      this.ctx.events.emit('well:listen', { at: pos, chime: key === 'E' });
    if (this.sameWell(pos) && requested === undefined) {
      if (this.search) return;
      this.options = this.options.filter((s) => !this.blocked.has(s.id));
      if (this.options.length) {
        this.choice = (this.choice + 1) % this.options.length;
        this.show();
        return;
      }
    }
    this.cancel();
    this.requested = requested;
    this.origin = pos.clone();
    this.search = this.atlas.clues(pos.x, pos.z, this.blocked);
    if (reroute) this.ctx.events.emit('toast', {
      text: '原入口已被阻挡，正在寻找其他入口…',
      seconds: 1.35,
    });
  }
  private show(missed = false) {
    this.route = undefined;
    const target = this.target;
    if (!target) return;
    this.bar.dataset.realm = String(target.variant);
    this.ctx.events.emit('realm:heard', { variant: target.variant });
    this.caption.textContent = this.names[target.variant]!.name + ' · ' + target.landmark;
    this.previous = '';
    this.bar.hidden = this.detour;
    this.ctx.events.emit('toast', {
      text: missed ? '这口井听不到想找的回声，罗盘指向了另一处。按 H 收起。'
        : this.askKey === 'E'
          ? this.options.length > 1 ? '鱼嘴指向回声，罗盘带你穿过街巷。井旁按 E 可以换一处。'
            : '铜鱼指向了唯一的回声。跟着罗盘穿过街巷，找一圈光。'
        : this.options.length > 1
          ? '跟随罗盘寻找光环，井旁再按 ' + this.askKey + ' 可更换线索'
          : '附近只听到一处回声，跟随罗盘寻找光环',
      seconds: 4,
    });
  }
  cancel() {
    this.route = undefined;
    this.requested = undefined;
    this.search?.return([]);
    this.search = undefined;
    this.origin = undefined;
    this.options = [];
    this.choice = -1;
    this.bar.hidden = true;
  }
  update() {
    const { input, player, arena, combat } = this.ctx;
    if (!this.detour && !input.suspended && input.pressed('dismissTrail') && (this.search || this.target)) {
      this.cancel();
      this.ctx.events.emit('toast', { text: '已收起墨境罗盘' });
      return;
    }
    if (this.search) {
      // Spread cold surveys over frames instead of blocking a keypress.
      const until = performance.now() + 1.25;
      do {
        const next = this.search.next();
        if (next.done) {
          this.search = undefined;
          this.options = next.value.filter((s) => !this.blocked.has(s.id));
          if (this.options.length) {
            // The atlas is already sorted by distance. Honour an explicit memory
            // first, then the nearest unfinished realm. A second listen still cycles.
            const wanted = this.options.findIndex(s => s.variant === this.requested);
            const unfinished = this.options.findIndex(s => !knowsRealm(this.ctx.state, s.variant));
            this.choice = wanted >= 0 ? wanted : Math.max(0, unfinished);
            this.show(this.requested !== undefined && wanted < 0);
          } else {
            this.cancel();
            this.ctx.events.emit('toast', { text: '远处没有回声，去别的村庄打听吧' });
          }
          break;
        }
      } while (performance.now() < until);
    }
    const hide = this.detour || !!arena?.inside || !combat.alive || this.hud.hidden || input.suspended;
    const p = player.position;
    if (!hide) {
      let seen: Marker | undefined;
      for (const marker of this.shown.values())
        if (marker.pos.distanceToSquared(p) < 18 ** 2) {
          seen = marker;
          break;
        }
      if (seen && seen.site.id !== this.notified && !seen.site.ruinId && seen.site.id !== this.target?.id) {
        this.ctx.events.emit('toast', {
          text: '发现墨境 · ' + this.names[seen.site.variant]!.name + '　靠近光环按 E',
        });
      }
      this.notified = seen?.site.id;
    }
    const target = this.target;
    if (!target) return;
    this.bar.hidden = hide;
    if (hide) return;
    const here = this.shown.get(target.id);
    const dest = here?.pos ?? target;
    if (this.ctx.wilderness.planet && chartAt(p.x,p.z) !== chartAt(dest.x,dest.z)) {
      this.cancel();
      this.ctx.events.emit('toast', {text:'已经远渡，井里的回声听不清了。试试当地的村井。'});
      return;
    }
    const d = Math.hypot(dest.x-p.x,dest.z-p.z);
    const leg = d>7 ? this.route : undefined;
    const aim = leg?.point ?? dest;
    const dx = aim.x - p.x, dz = aim.z - p.z;
    const bearing = Math.atan2(dx, -dz);
    const compass = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][
      (Math.round((bearing * 4) / Math.PI) + 8) % 8
    ]!;
    this.needle.style.transform = 'rotate(' + (bearing + player.yaw) + 'rad)';
    const reached = here && here.pos.distanceTo(p) <= GATE_REACH;
    const label = reached
      ? '已抵达'
      : d < 6 && here
        ? '靠近光环 · 注意高度差'
        : (leg?.via || compass) + '　' + Math.max(1, leg?.metres ?? Math.round(d)) + ' 米';
    if (label !== this.previous) {
      this.legend.textContent = label;
      this.previous = label;
    }
  }
  dispose() {
    this.cancel();
    this.bar.remove();
    this.shown.clear();
  }
}
