import * as THREE from 'three';
import { ALWAYS_COLOR } from './geometry-builder';
import { prepareBestiary } from './ink-bestiary';
import { makeInkAnimalMaterial } from './ink-material';
import type { VatTemplate } from './vat-crowd';

export interface BoneFrames {
  readonly clips:Record<string,{first:number,steps:number}>;
  readonly hover:number;
}

// One row per pose, three RGBA texels per joint. Each strip includes
// both endpoints so that a lookup never bleeds into a different clip.
export function bakeBoneCrowd(model:THREE.Object3D,mesh:THREE.SkinnedMesh,
  mixer:THREE.AnimationMixer,animations:readonly THREE.AnimationClip[],bounds:THREE.Box3):VatTemplate{
  const geometry=mesh.geometry.clone();
  const indices=prepareBestiary(geometry,true);
  geometry.setAttribute('aColor',new THREE.BufferAttribute(indices,1));
  geometry.setAttribute('aSurface',new THREE.BufferAttribute(new Float32Array(indices.length).fill(ALWAYS_COLOR),1));
  const clips:BoneFrames['clips']={};
  const width=mesh.skeleton.bones.length*3;
  const center=bounds.getCenter(new THREE.Vector3());
  let rows=0;
  const durations:[number,number,number]=[1,1,1];
  const tracks=animations.map(clip=>{
    const name=clip.name.slice(clip.name.lastIndexOf('_')+1);
    const steps=Math.min(96,Math.max(32,Math.ceil(clip.duration*32)));
    const at=['Idle','Walk','Run'].indexOf(name);
    if(at>=0)durations[at]=clip.duration;
    const spec=clips[name]={first:rows,steps};
    rows+=steps+1;
    return {clip,...spec};
  });
  const data=new Float32Array(width*rows*4);
  for(const {clip,first,steps} of tracks){
    mixer.stopAllAction();
    const action=mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce,1).play();
    action.clampWhenFinished=true;
    for(let i=0;i<=steps;i++){
      action.time=i/steps*clip.duration;
      mixer.update(0);
      model.updateMatrixWorld(true);
      mesh.skeleton.update();
      const src=mesh.skeleton.boneMatrices;
      let out=4*width*(first+i);
      for(let off=0;off<src.length;off+=16){
        for(let j=0;j<3;j++){
          data[out++]=src[off+j]!;
          data[out++]=src[off+4+j]!;
          data[out++]=src[off+8+j]!;
          data[out++]=src[off+12+j]! - (j===0?center.x:j===1?bounds.min.y:center.z);
        }
      }
    }
  }
  mesh.skeleton.dispose();
  const texture=new THREE.DataTexture(data,width,rows,THREE.RGBAFormat,THREE.FloatType);
  texture.needsUpdate=true;
  const material=makeInkAnimalMaterial();
  material.defines.BONE_CROWD='';
  material.defines.BESTIARY='';
  material.defines.PROP_ALBEDO='';
  material.uniforms.uVatTex={value:texture};
  material.side=THREE.DoubleSide;
  return {geometry,texture,material,texWidth:width,rowsPerFrame:1,restHeight:bounds.max.y-bounds.min.y,
    clipDurations:durations,bones:{clips,hover:clips.Flying ? .27 : 0}};
}
