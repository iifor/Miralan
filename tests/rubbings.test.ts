import { describe, expect, it } from 'vitest';
import { RUINS } from '@/content/templates';
import { FISH_SPECIES } from '@/content/fish';
import { rubbingFor } from '@/content/rubbings';
import { fishPrint, stonePrint } from '@/shell/journal/print';
import { FieldNotes } from '@/shell/journal/field';
import { pageFor } from '@/shell/journal/pages';
import { names } from '@/systems/dungeon/relic';
import { traceStone, readJournal } from '@/world/journey';
import { createWilderness } from '@/world/wilderness/generator';
import { ruinInCell, type Ruin } from '@/world/wilderness/ruins';
import { MemoryKeyValue } from '@/world/store';
import { headless } from './support/headless';

describe('drawings follow what was actually seen', () => {
  it('paints only the observed species, with a different cut for each fish', () => {
    const empty = fishPrint();
    expect(empty).not.toContain('id="tj-skin"');
    for (const species of FISH_SPECIES) {
      const image = fishPrint(species.key);
      expect(image).toContain(species.name);
      expect(image).toContain(species.flank.join(','));
      expect(image).not.toMatch(/NaN|undefined/);
      for (const other of FISH_SPECIES) if (other !== species) expect(image).not.toContain(other.name);
    }
  });
  it('keeps each day/night pair separate and links only relics already recovered', () => {
    const w = createWilderness(1042);
    const sites = new Map<number, Ruin>();
    for (let i = 0; i < 200 && sites.size < RUINS.length; i++) {
      const r = ruinInCell(w, i, 0);
      if (r) sites.set(r.template, r);
    }
    expect(sites.size).toBe(RUINS.length);
    const { ctx } = headless();
    Object.assign(ctx, { wilderness: w });
    const f = new FieldNotes(ctx, new MemoryKeyValue(), () => {});
    const read = () => JSON.stringify(pageFor(f, 'stone', [-2, 3]));
    const pairs = new Set<string>();
    for (const [index, site] of sites) {
      ctx.state.discovered.push(site.id);
      const spec = rubbingFor(index);
      const [variant, memory] = spec.match;
      const name = names[variant]![memory]!;
      ctx.state.growth.milestones.length = 0;
      f.reading = site.id;
      traceStone(f.book, site.id, false);
      expect(read()).toContain(spec.sun.title);
      for (const secret of [spec.moon.title, spec.both.detail, name, spec.postscript])
        expect(read()).not.toContain(secret);
      const moon = stonePrint(spec, 'moon');
      expect(moon).not.toContain('#f3ce8c');
      expect(moon).not.toContain(spec.both.title);
      expect(stonePrint(spec, 'sun')).not.toContain('#bfede3');
      traceStone(f.book, site.id, true);
      expect(read()).toContain(spec.both.detail);
      expect(read()).not.toContain(name);
      expect(read()).not.toContain(spec.postscript);
      ctx.state.growth.milestones.push('realm:' + variant + ':relics');
      expect(read()).toContain(name);
      expect(read()).toContain(spec.postscript);
      expect(f.revisit(site.id)).toBe(true);
      expect(readJournal(f.book).stoneAim).toBe(site.id);
      pairs.add(name);
    }
    expect(pairs.size).toBe(RUINS.length);
    expect(f.revisit('r-99_42')).toBe(false);
    f.select('roam');
    expect(f.book.stoneAim).toBeUndefined();
    expect(readJournal({ focus: 'stone', stoneAim: 'r1_1' }).stoneAim).toBeUndefined();
    f.dispose();
  });
});
