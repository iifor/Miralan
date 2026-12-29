import { eyePoses } from '@/engine/render/duo-portrait';
import { MathUtils, Mesh, Vector3, type Object3D } from 'three';
import { characterWetness } from '@/engine/render/character-paint';
import { shared } from '@/engine/render/ink-material';

// Use the authored eyelid bones and expression targets on each copy of the rig.
export function duoFace(model: Object3D) {
  let target: Mesh | undefined;
  model.traverse(m => {
    if (m instanceof Mesh && m.geometry.hasAttribute('_inkweather') && m.morphTargetDictionary?.Joy !== undefined) target = m;
  });
  const face = target;
  if (!face) return;
  const weights = face.morphTargetInfluences!, names = face.morphTargetDictionary!;
  const lids = model.getObjectByName('Lids'), line = model.getObjectByName('Blink'), eyes = model.getObjectByName('Eyes');
  const open = lids?.position.clone(), closed = line?.position.clone();
  const orbit = lids ?? eyes;
  const gaze = orbit && { lids: orbit, x: 0, y: 0 };
  if (gaze) eyePoses.set(face, gaze);
  // The rest displacement of Blink from Lids is 0.076 model units in the
  // exported rig. Follow the local lid axis under non-unit parent scales.
  const drop = lids && open && closed
    ? new Vector3(0, -0.0074 * open.distanceTo(closed) / 0.076, 0).applyQuaternion(lids.quaternion)
    : undefined;
  let wet = 0, eyelid = 0;
  let focusAt = 0.84, focusX = 0, focusY = 0, glance = 0;
  let time = 0, next = 1.6 + (model.id % 13) * 0.1;
  return (dt: number, clip: string, phase = 0) => {
    time += dt;
    const swimming = clip === 'Swim' || clip === 'TreadWater';
    const soak = swimming ? 1 : shared.uCharacterRain.value;
    wet = MathUtils.damp(wet, soak, swimming ? 4.8 : soak > wet ? 0.65 : 0.19, dt);
    characterWetness.set(face, wet < 0.005 ? 0 : wet);
    const age = time - next;
    const blink = MathUtils.smoothstep(age, 0, .067) * (1 - MathUtils.smoothstep(age, .105, .207));
    if (age > .21) next = time + 2.3 + 1.7 * Math.abs(Math.sin(time * 3.1));
    if (eyes) {
      const collapse = /Death|Defeat/.test(clip) ? .974 * MathUtils.smoothstep(phase, .06, .45) : 0;
      const wince = /Hit/.test(clip) ? .74 * (1 - MathUtils.smoothstep(phase,.35,.89)) : 0;
      eyelid = MathUtils.damp(eyelid, wince, wince > eyelid ? 28 : 14, dt);
      eyes.scale.y = 1 - Math.max(blink * .977, eyelid, collapse);
    }
    if (lids && line && open && closed) {
      lids.scale.y = 1 - .994 * blink;
      lids.position.lerpVectors(open, closed, .42 * MathUtils.smoothstep(blink, .82, 1));
      if (drop) lids.position.addScaledVector(drop, blink);
      // Bring the lash edge up as the last sliver of iris disappears.
      line.position.lerpVectors(closed, open, MathUtils.smoothstep(blink, 0.38, 0.866));
    }
    if (gaze) {
      // Hold the fixation between brief shifts. In action both eyes settle
      // back on the target, with no per-frame noise on the catchlights.
      if (time >= focusAt) {
        glance++;
        focusAt = time + 1.16 + 0.81 * Math.sin(3.61 * glance);
        focusX = glance % 3 ? 0.043 * Math.sin(2.34 * glance) : 0;
        focusY = glance % 3 ? 0.019 * Math.cos(1.84 * glance) : 0;
      }
      const still = /Idle|Hover|Sit|Victory/.test(clip);
      gaze.x = MathUtils.damp(gaze.x, still ? focusX : 0, 32, dt);
      gaze.y = MathUtils.damp(gaze.y, still ? focusY : 0, 25, dt);
    }
    const mood = /Death|Defeat/.test(clip) ? 'Sleepy' : /Hit/.test(clip) ? 'Sad'
      : /Attack|Punch|Slash|Shoot|Run|Sprint|Flying|Swim/.test(clip) ? 'Focus'
      : /Victory/.test(clip) ? 'Joy' : /Jump/.test(clip) ? 'Surprise' : 'Smirk';
    for (const [key, i] of Object.entries(names))
      weights[i] = MathUtils.damp(weights[i]!, key === mood ? (key === 'Smirk' ? .23 : key === 'Surprise' ? .35 : .84) : 0, 9, dt);
  };
}
