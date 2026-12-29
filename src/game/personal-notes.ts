import type { GameContext } from './types';
import type { WorldState } from '@/world/state';
import type { KeyValue } from '@/world/store';

type World = Pick<WorldState, 'id' | 'seed' | 'player'>;

const worldKey = (world: World) => world.id + ':' + world.seed;

/** All local evidence of a journey, from the first sight to a ferry ticket, uses
 * the same key. Local solo saves keep the original name, including old saves. */
export function notesKey(ctx: Pick<GameContext, 'state' | 'personalNotes'>): string {
  return ctx.personalNotes ?? worldKey(ctx.state);
}

function hasEntries(kv: KeyValue, key: string): boolean {
  if (kv.getItem('miralan:journal:' + key) || kv.getItem('miralan:ferry:' + key)) return true;
  for (const map of ['traveller-sights', 'realms', 'ink-onboarding', 'ink-captures']) {
    const raw = kv.getItem('miralan:' + map);
    if (!raw) continue;
    try {
      const data: unknown = JSON.parse(raw);
      if (data && typeof data === 'object' && Object.hasOwn(data, key)) return true;
    } catch {
      // Other collections can still identify an old notebook.
    }
  }
  return false;
}

/** The server can remember several travellers from one browser. Use the existing
 * stable birth seed, never the login token, as their local discriminator. One
 * returning traveller can keep using the original unscoped notebook. A new
 * arrival never adopts another person's entries, including on later visits. */
export async function onlineNotesKey(
  world: World,
  birth: number,
  kv?: KeyValue | null,
  human = true,
): Promise<string> {
  const key = worldKey(world);
  const personal = 'net:' + key + ':' + (birth >>> 0).toString(36);
  if (!kv || !human) return personal;
  const owner = 'miralan:first-traveller:' + key;
  const separate = 'miralan:new-traveller:' + personal;
  const assign = () => {
    const known = kv.getItem(owner);
    if (known) return known === personal ? key : personal;
    if (kv.getItem('miralan:last') === world.id || !hasEntries(kv, key)) return personal;
    if (!world.player) {
      kv.setItem(separate, '1');
      return personal;
    }
    if (kv.getItem(separate) || hasEntries(kv, personal)) return personal;
    kv.setItem(owner, personal);
    return key;
  };
  try {
    const locks = globalThis.navigator?.locks;
    return locks ? await locks.request(owner, assign) : assign();
  } catch {
    // A disabled or full store must never prevent joining a world.
    return personal;
  }
}
