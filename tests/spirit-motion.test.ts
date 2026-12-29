import { readFile } from 'node:fs/promises';
import { MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PLAYER_MODEL_ROSTER } from '@/content/player-model-roster';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { InkAnimal } from '@/systems/combat/ink-animal';
import { CONTACT_PHASE } from '@/content/attack-motion';
import { GroundSteps } from '@/systems/figures/attack-footwork';
import type { Pose } from '@/systems/combat/monster-figure';

const rest:Pose = {nativeOnly:true,x:0,y:0,z:0,yaw:Math.PI,walk:0,stride:0,t:0,attack:-1,hurt:0,dying:-1,air:false,colors:[]};
const loc = (node:Object3D)=>node.getWorldPosition(new Vector3());

it.each(PLAYER_MODEL_ROSTER.ink)('$name keeps the four pads, release and jump tied to gameplay',async hero=>{
  const bytes=await readFile(new URL('../public/models/miralan/'+hero.file+'.glb',import.meta.url));
  const gltf=await sharedGltfLoader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const mat=new MeshBasicMaterial();
  const actor=new InkAnimal(hero.key,gltf,mat);
  const step=new GroundSteps();
  const joint=(name:string)=>actor.root.getObjectByName(name)!;
  const pads=['ForeL','ForeR','HindL','HindR'].map(n=>joint(n+'Paw'));
  try{
    const draw=(p:Partial<Pose>)=>actor.pose({...rest,...p},1.65);
    draw({});
    const floor = loc(pads[0]!).y;
    const speed=2.45,dt=1/60;
    let support=0, worst=0, lowest=Infinity;
    const prev=pads.map(loc);
    // A spell starts and finishes during the run. Contact is measured in
    // world space, including the displacement between consecutive frames.
    for(let i=1;i<178;i++){
      step.advance(0,dt*speed,dt,Math.PI,hero.key);
      const phase=(i-44)*dt/.94;
      draw({t:i*dt,z:i*dt*speed,stride:1.45,groundSteps:step,attack:phase>=0&&phase<1?phase:-1});
      for(const [k,pad] of pads.entries()){
        const q=loc(pad),last=prev[k]!;
        lowest=Math.min(q.y,lowest);
        if(i>14 && Math.abs(q.y-floor)<.0002 && Math.abs(last.y-floor)<.0002){
          support++;
          worst=Math.max(worst,Math.abs(q.z-last.z));
        }
        last.copy(q);
      }
    }
    expect(support).toBeGreaterThan(200);
    expect(worst).toBeLessThan(.003);
    expect(lowest).toBeGreaterThan(floor-.002);
    draw({t:3.2});
    draw({t:3.4});
    const begin = [joint('Head'),joint('Tail5'),...pads].map(loc);
    draw({t:3.4,attack:0});
    for(const [i,bone] of [joint('Head'),joint('Tail5'),...pads].entries())
      expect(loc(bone).distanceTo(begin[i]!)).toBeLessThan(.001);
    let socket:Object3D|undefined;
    const focus=new Vector3(3,4,12);
    const release={t:3.8,attack:CONTACT_PHASE,aimTarget:focus,releaseSocket:(node:Object3D)=>{socket=node}};
    draw(release);
    expect(socket?.parent).toBe(joint('Head'));
    const from=loc(socket!);
    expect(socket!.getWorldDirection(new Vector3()).angleTo(focus.clone().sub(from))).toBeLessThan(.1);
    draw(release);
    expect(loc(socket!).distanceTo(from)).toBeLessThan(.0001);
    // The game owns the vertical trajectory. The turntable needs a full
    // ballistic arc, in the game only the leg tuck should remain.
    for(let i=0;i<=32;i++)draw({t:4.2+dt*i,air:true,y:1});
    const tuck=loc(pads[0]!).y-1;
    draw({clipName:'Jump',t:dt*32});
    expect(tuck).toBeGreaterThan(floor);
    expect(tuck).toBeLessThan(floor+.19);
    expect(loc(pads[0]!).y-tuck).toBeGreaterThan(.4);
    // Sampling after a terminal clip should hold the last frame.
    draw({t:1.49,clipName:'Death'});
    const down=loc(joint('Head'));
    draw({t:1.56,clipName:'Death'});
    expect(loc(joint('Head')).distanceTo(down)).toBeLessThan(.004);
  } finally {actor.dispose();mat.dispose()}
});
