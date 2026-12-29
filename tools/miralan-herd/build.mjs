// node tools/miralan-herd/build.mjs [output directory] [species...]
import { fileURLToPath } from 'node:url';
import { Hide } from './carve.mjs';
import { animal, herd } from './anatomy.mjs';
import { body } from './hide.mjs';
import { face } from './skull.mjs';
import { grooming } from './fringe.mjs';
import { collar } from './bell.mjs';
import { motion } from './clips.mjs';
import { save } from './write.mjs';
const [folder = fileURLToPath(new URL('../../public/models/countryside', import.meta.url)), ...ids] =
  process.argv.slice(2);
for (const name of ids.length ? ids : herd) {
  const b = animal(name),
    coat = new Hide(),
    nose = new Hide();
  body(coat, b);
  collar(coat, b);
  face(coat, nose, b);
  grooming(coat, b);
  save(folder, b, { Coat: coat, Muzzle: nose }, motion(b, coat));
}
