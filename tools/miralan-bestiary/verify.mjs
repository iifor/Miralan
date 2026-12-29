// Check the decoded files, including between keyframes. Usage mirrors build.mjs.
// --report=path.json also writes the per-clip extrema for motion review.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {AnimationMixer,Box3,LoopOnce,Sphere} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clocks,short} from './roster.mjs';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [folder='public/models',...selected]=process.argv.slice(2);
const report=selected.find(s=>s.startsWith('--report='))?.slice(9);
const wanted=selected.filter(k=>!k.startsWith('--'));
const results={},errors=[];
const k=/^(Walk|Run|Flying|Idle)$/;
const round=x=>+x.toFixed(5);
function square(a,b,c){return a*a+b*b+c*c}
function sampler(mesh,sphere,air){
 const geo=mesh.geometry;
 const {position,skinWeight,skinIndex,_hide:finish}=geo.attributes;
 const ix=skinIndex.array,wt=skinWeight.array,n=position.count;
 const pts=position.array,palette=mesh.skeleton.boneMatrices,joints=mesh.skeleton.bones;
 if(!finish||finish.count!==n||!mesh.bindMatrix.equals(mesh.matrixWorld))throw Error('Unexpected bind pose');
 const describe=i=>joints[ix[i*4]].name+' '+i;
 for(let i=0;i<n;i++){
   let sum=0;
   const role=finish.getX(i);
   if(role>=71&&role<=74&&joints[ix[i*4+1]]?.name!=='Lids')throw Error('Missing lid control '+i);
   if(role<64||role>95)throw Error('Unknown slot '+role);
   for(let k=0;k<4;k++){
      const j=i*4+k;
      if(ix[j]>=joints.length)throw Error('Missing joint '+ix[j]);
      sum+=wt[j];
   }
   if(sum!==255)throw Error('Invalid skin weight '+i);
 }
 // A triangle cannot change length under a rigid influence. Check the
 // remaining edges at every sample for tearing near a moving joint.
 const edges=[],indices=geo.index.array;
 const rest=new Float32Array(n*3),prev=new Float32Array(n*3),world=new Float32Array(n*3);
 for(let i=0;i<indices.length;i+=3)for(let p=0;p<3;p++){
   const a=indices[i+p],b=indices[i+(p+1)%3];
   if(ix[4*a]===ix[4*b]&&wt[4*a]===255&&wt[4*b]===255)continue;
   const s=a*3,t=b*3;
   const len=square(pts[s]-pts[t],pts[s+1]-pts[t+1],pts[s+2]-pts[t+2]);
   if(len>1e-6)edges.push(s,t,1/len);
 }
 return (scene,mixer,clip,height,floor)=>{
  mixer.stopAllAction();
  const drive=mixer.clipAction(clip).reset().setLoop(LoopOnce,1).play();
  drive.clampWhenFinished=true;
  const frames=Math.max(32,Math.ceil(clip.duration*60));
  const {center,radius}=sphere;
  let low=Infinity,high=-Infinity,reach=0,span=1,step=0,opening=0,maxClose=0;
  let lowAt='',stretchAt='',fastest='';
  for(let i=0;i<=frames;i++){
    drive.time=clip.duration*i/frames;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    mesh.skeleton.update();
    let min=Infinity;
    for(let j=0;j<n;j++){
      const a=j*3;
      const x=pts[a],y=pts[a+1],z=pts[a+2];
      let X=0,Y=0,Z=0;
      for(let k=j*4;k<j*4+4;k++){
        const amount=wt[k]/255;
        if(!amount)break;
        const m=16*ix[k];
        X+=amount*(x*palette[m]+y*palette[m+4]+z*palette[m+8]+palette[m+12]);
        Y+=amount*(x*palette[m+1]+y*palette[m+5]+z*palette[m+9]+palette[m+13]);
        Z+=amount*(x*palette[m+2]+y*palette[m+6]+z*palette[m+10]+palette[m+14]);
      }
      min=Math.min(min,Y);
      if(Y<low){low=Y;lowAt=i+' '+describe(j)}
      high=Math.max(high,Y);
      reach=Math.max(reach,square(X-center.x,Y-center.y,Z-center.z));
      if(i>0){
        const d=square(X-prev[a],Y-prev[a+1],Z-prev[a+2]);
        if(d>step){step=d;fastest=i+' '+describe(j)}
      }
      if(i===frames)opening=Math.max(opening,square(X-rest[a],Y-rest[a+1],Z-rest[a+2]));
      world[a]=X;world[a+1]=Y;world[a+2]=Z;
    }
    if(!i)rest.set(world);
    prev.set(world);
    maxClose=Math.max(maxClose,min-floor);
    for(let a=0;a<edges.length;a+=3){
       const u=edges[a],v=edges[a+1];
       const e=square(world[u]-world[v],world[u+1]-world[v+1],world[u+2]-world[v+2])*edges[a+2];
       if(e>span){span=e;stretchAt=i+' '+describe(u/3)+' '+describe(v/3)}
    }
  }
  const flight=air&&short(clip.name)!=='Death'?.27/.73:0;
  return {frames:frames+1,floor:round((low-floor)/height+flight),lowAt,high:round((high-floor)/height),
   unsupported:round(maxClose/height),radius:round(Math.sqrt(reach)/radius),stretch:round(Math.sqrt(span)),stretchAt,
   step:round(Math.sqrt(step)/height),fastest,loop:k.test(short(clip.name))?round(Math.sqrt(opening)/height):0};
 };
}


let samples=0;
for(const [id,clock] of Object.entries(clocks)){
 const group=id.includes('/')?id.split('/')[0]:'ink';
 if(wanted.length&&!wanted.includes(id)&&!wanted.includes(group))continue;
 const file=join(folder,group==='ink'?'quaternius/ink-'+id+'.glb':'wild/'+id+'.glb');
 const {scene,animations}=await loader.parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
 if(!scene.getObjectByName('Body')?.userData.inkForm)throw Error('Missing sculpt '+id);
 if(animations.length!==Object.keys(clock).length)throw Error('Clip count '+id);
 const mesh=scene.getObjectByProperty('isSkinnedMesh',true);
 const mixer=new AnimationMixer(scene),idle=animations.find(c=>short(c.name)==='Idle');
 mixer.clipAction(idle).play();
 mixer.update(0);
 scene.updateMatrixWorld(true);
 const bounds=new Box3().setFromObject(scene,true),sphere=bounds.getBoundingSphere(new Sphere());
 const height=bounds.max.y-bounds.min.y;
 const air=animations.some(c=>short(c.name)==='Flying');
 const scan=sampler(mesh,sphere,air);
 const clips={};
 for(const clip of animations){
   if(!clip.validate()||!(Math.abs(clock[clip.name]-clip.duration)<.0001))throw Error('Invalid clip '+clip.name+' '+id);
   const run=clips[short(clip.name)]=scan(scene,mixer,clip,height,bounds.min.y);
   if(!(run.radius<2.2&&run.loop<.001&&run.stretch<8&&Number.isFinite(run.floor)))errors.push([id,clip.name,run]);
   samples+=run.frames;
 }
 results[id]={height,clips};
 const max=field=>Math.max(...Object.values(clips).map(x=>x[field])).toFixed(3);
 const min=Math.min(...Object.values(clips).map(x=>x.floor)).toFixed(4);
 console.log(id,'min',min,'radius',max('radius'),'step',max('step'),'stretch',max('stretch'));
}
if(!samples)throw Error('No matching models');
console.log(Object.keys(results).length,'models,',samples,'poses');
if(report)writeFileSync(report,JSON.stringify(results,null,2)+'\n');
if(errors.length){console.error(errors);process.exitCode=1}
