import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {it,expect} from 'vitest';
import {sharedGltfLoader} from '@/engine/render/gltf-loader';
import {bakeVatTemplate,VatCrowdBatch} from '@/engine/render/vat-crowd';
import {color,MAX_COLORS} from '@/content/palette';
import {BeastMotion,bestiaryCycle} from '@/systems/combat/bestiary-motion';
import {InkAnimal} from '@/systems/combat/ink-animal';
import type {Pose} from '@/systems/combat/monster-figure';

const idle:Pose={x:1100000.125,y:4,z:-2930,yaw:1.24,walk:0,t:0,worldActor:2,stride:0,
  attack:-1,hurt:0,air:false,dying:-1,colors:[color('red'),color('sky')]};
const read=async(key:string)=>sharedGltfLoader.parseAsync(Uint8Array.from(readFileSync('public/models/wild/'+key+'.glb')).buffer,'');

it('keeps gait distance and airborne momentum when interrupting a bound', async()=>{
  const cycle=bestiaryCycle(await read('blob/Cat'))!;
  const motion=new BeastMotion(cycle,2);
  for(let i=0;i<=4;i++)motion.update({...idle,t:i/60,walk:i*.5,stride:.99});
  expect(motion.clip).toBe('Run');
  expect(motion.phase).toBeCloseTo(1/Math.PI);
  motion.update({...idle,t:5/60,walk:2,attack:0});
  expect(motion.previousWeight).toBe(1);
  expect(motion.previous).toBe('Run');
  expect(motion.previousPhase).toBeGreaterThan(1/Math.PI);
  motion.update({...idle,t:5/60+.275,attack:.55});
  expect(motion.phase).toBe(.55);
  expect(motion.previousWeight).toBe(0);
  motion.update({...idle,t:.43,hurt:.9});
  expect(motion.clip).toBe('Hit');
  motion.update({...idle,t:.625,dying:.6});
  expect(motion.clip).toBe('Death');
});

// Decode the rows exactly as the GLSL does, then compare the rendered
// placement against a live skinned mesh, including the translation at a
// large world coordinate. Any sign, transform-order or palette mismatch
// would show up at the distance at which the camera switches renderers.
it.each(['blob/Cat','blob/Wizard','blob/Alien','blob/Fish'] as const)(
  '%s keeps the same articulated pose at either side of the crowd cutoff',async key=>{
  const source=await read(key);
  const near=new InkAnimal(key,source,new THREE.MeshBasicMaterial(),{inked:true});
  const data=bakeVatTemplate(key,source)!;
  const root=new THREE.Group();
  const crowd=new VatCrowdBatch(root,data,1);
  const motion=new BeastMotion(bestiaryCycle(source)!,2);
  const mesh=near.root.getObjectByProperty('isSkinnedMesh',true) as THREE.SkinnedMesh;
  const {skinIndex,skinWeight,position}=mesh.geometry.attributes;
  const bytes=data.texture.image.data;
  expect(bytes).toBeInstanceOf(Float32Array);
  expect(data.texWidth).toBe(mesh.skeleton.bones.length*3);
  expect(data.material.defines.BONE_CROWD).toBe('');
  expect(bytes.byteLength).toBeLessThan(position!.count*16*48*.1);
  try{
    for(const pose of [{},{stride:1,walk:1.71},{attack:.55},{hurt:.361},{dying:.91}]){
      const p={...idle,...pose};
      const actor=motion.update(p);
      // Sample the settled action. Transitions intentionally interpolate
      // joint matrices on the crowd and local quaternions up close.
      actor.update({...p,t:.245});
      near.pose({...p,t:.245,nativeOnly:true,motion:actor},.85);
      near.root.updateMatrixWorld(true);
      crowd.begin();
      for(let k=0;k<3;k++)crowd.add(p.x+k,p.y,p.z,p.yaw,.85,0,0,0,p.dying,actor,p.colors);
      crowd.end();
      root.updateMatrixWorld(true);
      const far=root.children[0] as THREE.InstancedMesh;
      const attr=far.geometry.getAttribute('aVatAnim');
      expect(attr.getW(0)).toBe(p.colors[0]!+p.colors[1]!*MAX_COLORS);
      const matrix=new THREE.Matrix4();
      far.getMatrixAt(0,matrix);
      matrix.premultiply(far.matrixWorld);
      const t=attr.getX(0),sample=Math.floor(t),delta=t-sample;
      const r=new THREE.Vector3(),s=new THREE.Vector3(),vertex=new THREE.Vector3();
      let max=0;
      for(let i=0;i<position!.count;i+=19){
        mesh.getVertexPosition(i,r).applyMatrix4(mesh.matrixWorld);
        vertex.fromBufferAttribute(position!,i);
        s.set(0,0,0);
        for(let w=0;w<4;w++){
          const weight=skinWeight!.getComponent(i,w);
          if(!weight)continue;
          const j=skinIndex!.getComponent(i,w);
          for(let frame=0;frame<2;frame++)for(let d=0;d<3;d++){
            const u=4*(data.texWidth*(sample+frame)+j*3+d);
            const value=bytes[u]!*vertex.x+bytes[u+1]!*vertex.y+bytes[u+2]!*vertex.z+bytes[u+3]!;
            s.setComponent(d,s.getComponent(d)+value*weight*(frame?delta:1-delta));
          }
        }
        max=Math.max(max,s.applyMatrix4(matrix).distanceTo(r));
      }
      expect(max,JSON.stringify(pose)).toBeLessThan(.006);
    }
  }finally{
    near.dispose();crowd.dispose();
    data.geometry.dispose();data.texture.dispose();data.material.dispose();
  }
});
