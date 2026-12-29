import type { GameContext } from '@/game/types';
import type { Patch } from '@/world/patch';
import { areaKey, canReachAltar, CAPTURE_SECONDS, inInfectionArea, type InkSite } from '@/world/infection';
import { travelAltar } from '@/world/city/travel-altar';
import { worded } from '@/world/wording';
import { npcBattles } from './npc-combat';

interface Trace {
  person: string;
  site: InkSite;
  at: number;
  city?: string;
  since?: number;
  retry?: boolean;
}

/** A deliberately selected rubbing or return visit has first use of T on the plinth. */
export const readingAltar = new WeakMap<GameContext, (city: string) => boolean>();
const fronts = new WeakMap<GameContext, InkFront>();
export function freshTrace(ctx: GameContext, city: string) {
  return fronts.get(ctx)?.fresh(city);
}

/** Overruns anywhere still require the whole population survey. At the altar only,
 * keep a player's blocked trace alive while they actually stay to contest it. */
export class InkFront {
  private readonly pending = new Map<string, Trace>();
  constructor(private readonly ctx: GameContext) {
    fronts.set(ctx, this);
  }

  note(patch: Patch) {
    const { state } = this.ctx;
    if (patch.kind === 'death' || patch.kind === 'baptize' || patch.kind === 'chooseFaction') {
      for (const [key, trace] of this.pending) if (trace.city) this.pending.delete(key);
    }
    const struck = patch.kind === 'infectNpc' || patch.kind === 'defeatNpc';
    const site = struck ? patch.site : patch.kind === 'death' && patch.inkMonster ? state.infectedAt : null;
    if (!site) return;
    const person = struck ? patch.person : 'player';
    const event: Trace = { person, site, at: state.clock + 0.55 };
    if (struck && patch.byPlayer && state.infectedAt && person.startsWith('resident:')) {
      const city = this.ctx.wilderness?.townAt(site.x, site.z)?.cityId;
      const saved = city && state.cities.get(city);
      const layout = city && this.ctx.cities?.byId?.(city);
      const fall = state.infectedPeople.get(person);
      if (city && saved && layout && canReachAltar(fall, travelAltar(layout), saved, state.clock)) {
        event.city = city;
        event.since = fall.since;
      }
    }
    this.pending.set(areaKey(site), event);
    return true;
  }

  private valid(trace: Trace) {
    const { state, combat, arena, scenes, player } = this.ctx;
    const ref = scenes.active.ref;
    const city = trace.city;
    if (
      !city ||
      ref.kind !== 'city' ||
      ref.id !== city ||
      state.observing ||
      !combat.infected ||
      !combat.alive ||
      arena?.inside ||
      player.flying ||
      player.gliding ||
      !inInfectionArea(trace.site, player.position)
    )
      return false;
    const saved = state.cities.get(city);
    const layout = this.ctx.cities.byId(city);
    const fall = state.infectedPeople.get(trace.person);
    return !!(
      layout &&
      saved &&
      canReachAltar(fall, travelAltar(layout), saved, state.clock) &&
      fall.since === trace.since &&
      fall.x === trace.site.x &&
      fall.z === trace.site.z
    );
  }

  fresh(city: string) {
    let recent: Trace | undefined;
    for (const t of this.pending.values())
      if (t.city === city && t.retry && (!recent || t.since! > recent.since!) && this.valid(t)) recent = t;
    if (recent)
      return { site: recent.site, remaining: CAPTURE_SECONDS - (this.ctx.state.clock - recent.since!) };
  }

  private defended(site: InkSite) {
    const { state, player, scenes } = this.ctx;
    if (this.ctx.net?.contestedByPeer?.(site)) return true;
    if (!state.observing && !state.infectedAt && inInfectionArea(site, player.position)) return true;
    const battles = npcBattles(this.ctx),
      physics = scenes.active.physics;
    for (const p of battles.people)
      if (p.alive && p.physics === physics && inInfectionArea(site, p.position)) return true;
    for (const hasHealthy of battles.census) if (hasHealthy(physics, site.x, site.z)) return true;
    return false;
  }

  update() {
    const { state } = this.ctx;
    for (const [key, event] of this.pending) {
      if (event.at > state.clock) continue;
      const { site, person } = event;
      const fallen = state.infectedPeople.get(person);
      if (
        state.inkAreas.has(key) ||
        (fallen?.defeated && !fallen.fallenHuman) ||
        (event.retry && !this.valid(event))
      ) {
        this.pending.delete(key);
        continue;
      }
      if (this.defended(site)) {
        if (event.city && this.valid(event)) {
          event.retry = true;
          event.at = state.clock + 0.2;
        } else this.pending.delete(key);
        continue;
      }
      this.pending.delete(key);
      if (!this.ctx.apply({ kind: 'overrun', person, site }).ok) continue;
      const town = person.startsWith('resident:') && this.ctx.wilderness?.townAt(site.x, site.z);
      if (town) {
        const saved = state.cities.get(town.cityId);
        const layout = this.ctx.cities?.byId?.(town.cityId);
        // Remote play queues both requests. Do not enqueue an impossible capture for
        // every street skirmish. Solo fixtures can still rely on the patch's own layout.
        const valid =
          saved &&
          (saved.completed || saved.peaceful) &&
          (layout ? canReachAltar(fallen, travelAltar(layout), saved, state.clock) : !this.ctx.net);
        if (valid && this.ctx.apply({ kind: 'captureVillage', city: town.cityId, person }).ok) {
          for (const [k, pending] of this.pending) if (pending.city === town.cityId) this.pending.delete(k);
          continue;
        }
      }
      if (!this.ctx.net)
        this.ctx.events.emit('toast', {
          text: worded(state, {
            villager: '这一带守着的人倒下了，墨正在漫开',
            ink: '这一带守着的人倒下了，这里开始有回应',
            traveller: '这一带守着的人倒下了，地面正在变黑',
          }),
          seconds: 5,
        });
    }
  }

  dispose() {
    this.pending.clear();
    fronts.delete(this.ctx);
  }
}
