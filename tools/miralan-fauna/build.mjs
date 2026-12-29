// Rebuild the field guide or a subset by species.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { save } from '../miralan-herd/write.mjs';
import { mammals, makeMammal } from './mammals.mjs';

import { birds, makeBird } from './birds.mjs';
import { insects, makeInsect } from './bugs.mjs';
import { airborne, makeAirborne } from './flight.mjs';
import { crawlers, makeCrawler } from './many-legs.mjs';
import { amphibians, makeFrog } from './frog.mjs';
import { reptiles, makeReptile } from './reptiles.mjs';
import { sprouts, makeSprout } from './sprout.mjs';
import { elders, makeElder } from './elder.mjs';
import { springs, makeSpring } from './pool.mjs';
import { ores, makeOre } from './ore.mjs';
import { keepers, makeKeeper } from './lantern.mjs';
import { wyrms, makeWyrm } from './wyrm.mjs';
const makers = new Map();
function group(species, fn) {
  for (const id of species) makers.set(id, fn);
}
group(mammals, makeMammal);

group(birds, makeBird);
group(insects, makeInsect);
group(airborne, makeAirborne);
group(crawlers, makeCrawler);
group(amphibians, makeFrog);
group(reptiles, makeReptile);
group(sprouts, makeSprout);
group(elders, makeElder);
group(springs, makeSpring);
group(ores, makeOre);
group(keepers, makeKeeper);
group(wyrms, makeWyrm);
const [folder = fileURLToPath(new URL('../../public/models/fauna/', import.meta.url)), ...names] =
  process.argv.slice(2);
const requested = names.length ? names : [...makers.keys()];
for (const id of requested) if (!makers.has(id)) throw Error('Unknown species ' + id);
// Meshopt's simplification of ties can depend on the previous mesh.
// Start each sculpt with a fresh WASM heap so individual rebuilds and
// the complete field guide produce byte-identical releases.
for (const id of requested) {
  if (requested.length > 1) {
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), folder, id], { stdio: 'inherit' });
    continue;
  }
  const make = makers.get(id);
  const b = make(id);
  save(folder, b, { Coat: b.g }, b.clips);
}
