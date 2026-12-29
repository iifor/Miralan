// Sample the actual compressed release files, including interpolated frames.
// node tools/miralan-fauna/verify.mjs [path to models] [species ...]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AnimationMixer, Box3, Sphere } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [folder = 'public/models', ...selected] = process.argv.slice(2);
const herd = ['Cow', 'Donkey', 'Horse', 'Fox'];
const all = readdirSync(join(folder, 'fauna'))
  .filter((f) => f.endsWith('.glb'))
  .map((f) => f.slice(0, -4))
  .concat(herd);

function checkSkin(mesh) {
  const { position, skinWeight, skinIndex, _hide: finish } = mesh.geometry.attributes;
  if (!finish || finish.count !== position.count || !mesh.bindMatrix.equals(mesh.matrixWorld))
    throw Error('Unexpected bind frame');
  const joints = mesh.skeleton.bones;
  for (let i = 0; i < position.count; i++) {
    const a = 4 * i;
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const id = skinIndex.array[a + j],
        weight = skinWeight.array[a + j];
      if (id >= joints.length || (!weight && id !== 0 && (j !== 1 || joints[id].name !== 'Lids')))
        throw Error('Unexpected joint at ' + i);
      sum += weight;
    }
    if (sum !== 255) throw Error('Invalid weights at ' + i);
  }
}

// The same local envelope that the renderer uses for the frustum test.
// Test every vertex of each surface, including small ornaments and cuffs.
function extent(mesh, center) {
  const { position, skinWeight, skinIndex } = mesh.geometry.attributes;
  const indices = skinIndex.array,
    weights = skinWeight.array,
    points = position.array;
  const palette = mesh.skeleton.boneMatrices;
  mesh.skeleton.update();
  let far = 0;
  for (let i = 0; i < position.count; i++) {
    const x = points[3 * i],
      y = points[3 * i + 1],
      z = points[3 * i + 2];
    let X = -center.x,
      Y = -center.y,
      Z = -center.z;
    for (let j = 4 * i; j < 4 * i + 4; j++) {
      const a = weights[j] / 255;
      if (!a) continue;
      const m = indices[j] * 16;
      X += a * (x * palette[m] + y * palette[m + 4] + z * palette[m + 8] + palette[m + 12]);
      Y += a * (x * palette[m + 1] + y * palette[m + 5] + z * palette[m + 9] + palette[m + 13]);
      Z += a * (x * palette[m + 2] + y * palette[m + 6] + z * palette[m + 10] + palette[m + 14]);
    }
    far = Math.max(far, X * X + Y * Y + Z * Z);
  }
  return Math.sqrt(far);
}

let samples = 0;
for (const id of selected.length ? selected : all) {
  if (!all.includes(id)) throw Error('Unknown animal ' + id);
  const file = join(folder, herd.includes(id) ? 'countryside' : 'fauna', id + '.glb');
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  const mixer = new AnimationMixer(scene);
  const idle = animations.find((a) => a.name.endsWith('|Idle'));
  if (!idle) throw Error(id + ' has no idle pose');
  mixer.clipAction(idle).play();
  mixer.update(0);
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((object) => {
    if (object.isSkinnedMesh) meshes.push(object);
  });
  for (const mesh of meshes) checkSkin(mesh);
  const sphere = new Box3().setFromObject(scene, true).getBoundingSphere(new Sphere());
  let maxFactor = 0,
    worst,
    poses = 0;
  for (const clip of animations) {
    if (!clip.validate()) throw Error('Invalid clip ' + clip.name);
    mixer.stopAllAction();
    const action = mixer.clipAction(clip).reset().play();
    const n = Math.ceil(clip.duration * 60);
    for (let i = 0; i <= n; i++) {
      action.time = (clip.duration * i) / n;
      mixer.update(0);
      scene.updateMatrixWorld(true);
      poses++;
      for (const mesh of meshes) {
        const f = extent(mesh, sphere.center) / sphere.radius;
        if (!(f <= 2.2))
          throw Error(id + ' outside bound at ' + clip.name + ' frame ' + i + ' by factor ' + f);
        if (f > maxFactor) {
          maxFactor = f;
          worst = clip.name.split('|').pop();
        }
      }
    }
  }
  console.log(id, poses, 'poses, radius factor', maxFactor.toFixed(3), 'in', worst);
  samples += poses;
}
console.log('Checked', samples, 'poses');
