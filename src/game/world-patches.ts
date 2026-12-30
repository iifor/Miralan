import type { GameContext } from './types';
import { type Fix, applyFix } from '@/world/net/fix';
import { standInSlice, withSlice } from '@/world/net/slices';
import { type Patch, type PatchContext, applyPatch, rewardRestoration } from '@/world/patch';
import { levelOf } from '@/world/progression';

/** World and inventory changes have different owners. Only announce personal gains
 * when they actually land here, including a teammate's first restoration. */
function trackGains(ctx: GameContext, patch: Patch) {
  const { state, events } = ctx;
  const xp = state.growth.xp;
  const ink = state.inventory.ink;
  const before = levelOf(xp);
  const points = state.growth.points;
  const weapons = state.inventory.weapons.length;
  const glider = state.inventory.glider;
  return () => {
    const level = levelOf(state.growth.xp);
    const city = patch.kind === 'restoreAltar' || patch.kind === 'complete' ? patch.city : undefined;
    if (level > before) events.emit('growth:level', { level, ...(city && { source: 'altar' as const }) });
    for (const key of state.inventory.weapons.slice(weapons)) events.emit('weapon:unlocked', { key });
    if (state.growth.points > points)
      events.emit('growth:points', {
        gained: state.growth.points - points,
        total: state.growth.points,
        source: city ? 'altar' : patch.kind === 'claimRealm' ? 'realm' : undefined,
      });
    if (city && state.growth.points > points)
      events.emit('city:rewarded', {
        city,
        level: level > before ? level : undefined,
        points: state.growth.points - points,
        xp: state.growth.xp - xp,
        ink: state.inventory.ink - ink,
        glider: !glider && state.inventory.glider,
      });
  };
}

/** Shared victories must wait for the host. A local journal entry cannot be rolled
 * back by a later inventory correction. Solo worlds still resolve immediately. */
export function playerPatches(ctx: GameContext, rules: PatchContext): GameContext['apply'] {
  return (patch) => {
    if (
      ctx.net &&
      (patch.kind === 'overrun' ||
        patch.kind === 'captureVillage' ||
        patch.kind === 'restoreAltar' ||
        patch.kind === 'startCounterattack' ||
        patch.kind === 'finishCounterattack')
    ) {
      if (ctx.net.down) return { ok: false, reason: '联机已断开，请重新加入房间' };
      ctx.net.sendPatch(patch);
      return { ok: true };
    }
    const gains = trackGains(ctx, patch);
    const result = applyPatch(ctx.state, patch, rules);
    if (result.ok) {
      ctx.net?.sendPatch(patch);
      ctx.events.emit('patch:applied', { patch });
      gains();
    } else ctx.events.emit('patch:rejected', { patch, reason: result.reason });
    return result;
  };
}

export function serverPatches(ctx: GameContext, rules: PatchContext) {
  // Apply peers' actions to a stand-in so their loot never goes into our pack.
  const standIn = standInSlice();
  const reconcile = (fix: Fix | null): void => {
    const c = applyFix(ctx.state, fix);
    if (!c.city) return;
    if (fix?.city?.completed === true && fix.city.reward === true) {
      const gains = trackGains(ctx, { kind: 'restoreAltar', city: c.city });
      if (rewardRestoration(ctx.state, c.city)) gains();
    }
    for (const monster of c.defeated)
      ctx.events.emit('patch:applied', { patch: { kind: 'defeat', city: c.city, monster }, remote: true });
  };
  const run = (patch: Patch, fix: Fix | null): void => {
    const r = withSlice(ctx.state, standIn, () =>
      applyPatch(
        ctx.state,
        patch,
        patch.kind === 'captureVillage' && patch.quiet ? { ...rules, witnessedVigil: true } : rules,
      ),
    );
    // Clock skew, other defenders and earlier corrections can all make a local
    // simulation disagree. The host's ownership goes in before anyone reads it.
    if (patch.kind === 'captureVillage' || patch.kind === 'restoreAltar') {
      reconcile(fix);
      const after = ctx.state.cities.get(patch.city);
      const restored = patch.kind === 'restoreAltar';
      if (after && !after.peaceful && after.completed === restored && (r.ok || fix?.city?.id === patch.city))
        ctx.events.emit('patch:applied', {
          patch,
          remote: true,
          ...(restored && typeof fix?.city?.reward === 'boolean' && { settled: true }),
        });
      return;
    }
    if (r.ok) ctx.events.emit('patch:applied', { patch, remote: true });
    reconcile(fix);
  };

  // Preserve order within each town. A cold layout across the continent must
  // never block an altar in front of us until *after* our own acknowledgement.
  const waiting = new Map<string, { patch: Patch; fix: Fix | null; since: number }[]>();
  const drain = (city: string) => {
    const queue = waiting.get(city);
    if (!queue) return;
    waiting.delete(city);
    for (const w of queue) run(w.patch, w.fix);
  };
  return {
    apply(patch: Patch, fix: Fix | null): void {
      if ('city' in patch) {
        if (!ctx.cities.byId(patch.city)) {
          const e = ctx.cities.entranceOf(patch.city);
          if (!e) return;
          ctx.cities.prefetch(e);
          const queue = waiting.get(patch.city) ?? [];
          queue.push({ patch, fix, since: performance.now() });
          waiting.set(patch.city, queue);
          return;
        }
        drain(patch.city);
      }
      run(patch, fix);
    },
    flush(): void {
      for (const [city, queue] of waiting)
        if (ctx.cities.byId(city) || performance.now() - queue[0]!.since >= 3000) drain(city);
    },
    correct(fix: Fix | null): void {
      if (fix?.city) drain(fix.city.id);
      reconcile(fix);
    },
  };
}
