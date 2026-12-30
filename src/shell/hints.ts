// Short lessons belong to this browser. Discoveries belong to one traveller in one world.
// Several games can be open at once. Re-read the shared table before a change, only
// decoding it when the stored text has changed. Don't write if access was denied.
function progressTable<T>(key: string, limit = 20) {
  let raw: string | null = null;
  let cache: Record<string, T> = Object.create(null);
  let writable = false;
  function read() {
    let value: string | null;
    try {
      value = localStorage.getItem(key);
      writable = true;
    } catch {
      writable = false;
      return cache;
    }
    if (value !== raw) {
      raw = value;
      cache = Object.create(null);
      try {
        const data = value && JSON.parse(value);
        if (data && typeof data === 'object' && !Array.isArray(data)) Object.assign(cache, data);
      } catch {
        // Discard a damaged table, without affecting any of the others.
      }
    }
    return cache;
  }
  return {
    get: (id: string) => read()[id],
    update(id: string, change: (previous: T | undefined) => T | undefined) {
      const table = read();
      const next = change(table[id]);
      if (table[id] === next) return;
      // Refresh the age of an edited world before evicting an inactive one.
      delete table[id];
      if (next !== undefined) table[id] = next;
      const keys = Object.keys(table);
      for (let i = 0; i < keys.length - limit; i++) delete table[keys[i]!];
      if (!writable) return;
      try {
        const text = JSON.stringify(table);
        localStorage.setItem(key, text);
        raw = text;
      } catch {
        // A full quota still allows this session to remember its discoveries.
      }
    },
  };
}

const inkCaptures = progressTable<string[]>('miralan:ink-captures');
const inkOnboard = progressTable<boolean>('miralan:ink-onboarding');
const realms = progressTable<SavedRealms>('miralan:realms');
const seen = progressTable<number>('miralan:hints', Infinity);
const traveller = progressTable<SavedSights>('miralan:traveller-sights');

export function loadInkCaptures(worldKey: string): readonly string[] {
  const list = inkCaptures.get(worldKey);
  return Array.isArray(list) ? list : [];
}

export function recordInkCapture(worldKey: string, cityId: string): void {
  inkCaptures.update(worldKey, (old) => {
    if (!Array.isArray(old)) return [cityId];
    return old.includes(cityId) ? old : [...old, cityId];
  });
}

export function removeInkCapture(worldKey: string, cityId: string): void {
  inkCaptures.update(worldKey, (old) =>
    Array.isArray(old) && old.includes(cityId) ? old.filter((id) => id !== cityId) : old,
  );
}

export function loadInkOnboardingDone(worldKey: string): boolean {
  return inkOnboard.get(worldKey) === true;
}

export function saveInkOnboardingDone(worldKey: string): void {
  inkOnboard.update(worldKey, () => true);
}

export interface SavedSights {
  altar: boolean;
  ink: boolean;
}

export interface RealmRecord {
  cleared: boolean;
  relics: number;
  /** Which impressions we can actually read. Old totals of 1 or 2 have no known identities. */
  mask?: number;
}

export type SavedRealms = Record<number, RealmRecord>;

export function loadRealmProgress(worldKey: string): SavedRealms {
  return cleanRealms(realms.get(worldKey));
}

function cleanRealms(entry?: SavedRealms): SavedRealms {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return {};
  const out: SavedRealms = {};
  for (const variant of [0, 1, 2]) {
    const r = entry[variant];
    if (r && typeof r === 'object' && !Array.isArray(r)) {
      const mask = Number.isInteger(r.mask) && r.mask! > 0 && r.mask! <= 7 ? r.mask! : 0;
      out[variant] = {
        cleared: r.cleared === true,
        relics: Math.max(
          relicCount(mask),
          Number.isFinite(r.relics) ? Math.max(0, Math.min(3, Math.floor(r.relics))) : 0,
        ),
        ...(mask ? { mask } : {}),
      };
    }
  }
  return out;
}

export function relicCount(mask: number): number {
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
}

export function knownRelics(record?: RealmRecord): number {
  return record?.relics === 3 ? 7 : (record?.mask ?? 0);
}

export function saveRealmProgress(
  worldKey: string,
  variant: number,
  cleared: boolean,
  relics: number,
  picked = 0,
): RealmRecord {
  let next!: RealmRecord;
  realms.update(worldKey, (entry) => {
    const world = cleanRealms(entry);
    const prev = world[variant];
    const mask = (prev?.mask ?? 0) | (picked & 7);
    next = {
      cleared: prev?.cleared === true || cleared,
      relics: Math.max(prev?.relics ?? 0, relicCount(mask), Math.max(0, Math.min(3, Math.floor(relics)))),
      ...(mask ? { mask } : {}),
    };
    world[variant] = next;
    return world;
  });
  return next;
}

export function loadTravellerSights(worldKey: string): SavedSights {
  const entry = traveller.get(worldKey);
  return { altar: entry?.altar === true, ink: entry?.ink === true };
}

export function saveTravellerSights(worldKey: string, sights: SavedSights): void {
  traveller.update(worldKey, (before) => ({
    altar: sights.altar || before?.altar === true,
    ink: sights.ink || before?.ink === true,
  }));
}

export function clearTravellerSights(worldKey: string): void {
  traveller.update(worldKey, () => undefined);
}

/** Count the lesson only when the caller should actually show it. */
export function lesson(id: string, times = 1): boolean {
  let show = false;
  seen.update(id, (previous) => {
    const count = Number.isSafeInteger(previous) ? previous! : 0;
    if (count >= times) return previous;
    show = true;
    return count + 1;
  });
  return show;
}
