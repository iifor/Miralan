import { expect, it } from 'vitest';
import { BIOMES } from '@/content/biomes';
import type { Wilderness } from '@/world/wilderness/generator';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';

it('does not double a word across the join of a regional name, or move a region on the map', () => {
  for (const kind of ['plain', 'mountain', 'forest', 'snow', 'desert']) {
    const w = {
      seed: 5717,
      climate: () => ({ aridity: kind === 'desert' ? 1 : 0 }),
      biomeAt: () => BIOMES.findIndex((b) => b.key === kind),
      heightAt: () => (kind === 'snow' ? 300 : 4),
    } as unknown as Wilderness;
    const names = new Set<string>();
    for (let x = -600; x < 600; x++) {
      const place = wildernessPlaceAt(w, x * 480, -1);
      names.add(place.name);
      if (x === 0) {
        expect(place.key).toBe('wild:' + kind + ':0,-1');
        expect(wildernessPlaceAt(w, 479, -3)).toEqual(place);
      }
    }
    expect(names.size).toBeGreaterThan(15);
    for (const name of names) {
      expect(name.length).toBeGreaterThanOrEqual(3);
      expect(new Set(name).size).toBe(name.length);
    }
  }
});
