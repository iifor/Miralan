import * as THREE from 'three';
import { color } from '@/content/palette';
import { hashAt } from '@/world/math/hash';
import { type Face, villageHead } from './resident-portrait';
import { keepsHair, villageHair } from './resident-hair';
import { kayFace, rpgHead, travellerFace, masked } from './resident-masks';
import { villageDress } from './resident-clothing';
import { Sculpt, mix, rgb } from './sculpt';

const palette=[0x805034,0x535e89,0x397573,0x84567b,0x624033];

function expression(pose:THREE.Vector3,seed:number) {
  let t=0, next=1.02+(seed%37)*.063, wink=0;
  return (dt:number, clip:string)=>{
    t+=dt;
    const age=t-next;
    const closed=/Death|Defeat/.test(clip);
    const worried=/Hit|Attack|Slash|Punch/.test(clip);
    const blink=THREE.MathUtils.smoothstep(age,0,.061)*(1-THREE.MathUtils.smoothstep(age,.105,.211));
    if(age>.22) next=t+2.51+1.87*Math.abs(Math.sin(t*1.64+seed%13));
    wink=THREE.MathUtils.damp(wink,closed?1:worried?.31:0,closed?12:9,dt);
    pose.x=Math.min(.997,blink+(1-blink)*wink);
    const beat=(t+(seed%7)*.38)*1.23;
    pose.y=.062*Math.tanh(3*Math.sin(beat)+Math.sin(beat*3));
    pose.z=.036*Math.sin(beat*1.57);
  };
}

/** Keep the bind vertices available to size and pose the original body. The
 * old painted dots and planar skull no longer contribute triangles. */
function carveHead(mesh:THREE.SkinnedMesh, origin:THREE.Vector3, scale:number, head:number, key:string) {
  const g=mesh.geometry,idx=g.index;
  const p=g.getAttribute('position'),j=g.getAttribute('skinIndex'),c=g.getAttribute('_inkcolor');
  const mask=new Uint8Array(p.count);
  const unusual=/Goblin|Zombie/.test(key);
  const dye=g.getAttribute('_inkdye');
  for(let i=0;i<p.count;i++){
    if(Math.abs((p.getX(i)-origin.x)/scale)>.782)mask[i]=1;
    if(j.getX(i)!==head)continue;
    const y=(p.getY(i)-origin.y)/scale, z=(p.getZ(i)-origin.z)/scale,x=Math.abs((p.getX(i)-origin.x)/scale);
    const a=c.getX(i);
    if(/\/Cow$|Pug/.test(key)){if(y>-.092)mask[i]=1;continue;}
    if(/Knight/.test(key))continue;
    if(/NinjaMale$|NinjaSand$/.test(key)){
      if(a===color('ink')&&x<.18&&z>.181&&y>.161)mask[i]=1;
      continue;
    }
    if(!keepsHair(key)&&dye?.getX(i)===3)mask[i]=1;
    if(a===color('ink')&&y>.161&&y<.394&&z>.221&&x<.242&&dye?.getX(i)!==3)mask[i]=1;
    if(a===color('skinWarm')&&dye?.getX(i)===5&&y>-.066)mask[i]=1;
    if(unusual&&a===color('bark')&&y>-.066&&x<.309)mask[i]=1;
  }
  const keep:number[]=[];
  for(let i=0;i<(idx?.count??p.count);i+=3){
    const a=idx?.getX(i)??i,b=idx?.getX(i+1)??i+1,c=idx?.getX(i+2)??i+2;
    if(mask[a]||mask[b]||mask[c])continue;
    keep.push(a,b,c);
  }
  g.setIndex(keep);
}

function paintVillage(mesh:THREE.SkinnedMesh,mat:THREE.ShaderMaterial,face:Face,key:string){
  const g=mesh.geometry;
  const pigment=g.getAttribute('aColor'), surface=g.getAttribute('aCharacterMaterial');
  const tint=new Uint8Array(pigment.count*3);
  for(let i=0;i<pigment.count;i++){
    let c=rgb(pigment.getX(i));
    const type=surface.getX(i);
    if(type===2)c=face.skin;
    else if(type===3)c=face.hair;
    else if(type===0)c=mix(c,0x42333d,.122);
    if(key==='animated/NinjaSand'&&type===0)c=mix(c,0x654220,.66);
    tint[i*3]=c>>16;tint[i*3+1]=c>>8;tint[i*3+2]=c;
  }
  g.setAttribute('aSculptColor',new THREE.Uint8BufferAttribute(tint,3,true));
  mesh.material=mat;
}

function village(b:Sculpt, key:string, face:Face, mat:THREE.ShaderMaterial, dyes?:readonly number[]){
  const head=b.anchor('Head'), scale=(b.anchor('Head_end').y-head.y)/.39536;
  const body=b.source;
  const mask=body.geometry.getAttribute('_inkdye');
  const pigments=body.geometry.getAttribute('_inkcolor');
  let defaultCoat=color('teal');
  for(let i=0;i<pigments.count;i++)if(mask?.getX(i)===1&&pigments.getX(i)!==color('ink')){
    defaultCoat=pigments.getX(i); break;
  }
  paintVillage(body,mat,face,key);
  carveHead(body,head,scale,b.index('Head'),key);
  if(!/Knight|NinjaMale$|NinjaSand$|\/Cow$|Pug/.test(key)){
    b.frame('Head',head,scale);
    if(!keepsHair(key)&&!/SoldierMale/.test(key))villageHair(b,face,key);
    villageHead(b,face,/Viking|ChefHat|Wizard|OldClassyMale/.test(key),!/Ninja|Soldier/.test(key));
  } else masked(b,key,face,scale);
  villageDress(b,scale,face,key,rgb(dyes?.[1]??defaultCoat),rgb(dyes?.[4]??color('bark')));
}

export function dressResident(model:THREE.Object3D,meshes:THREE.Mesh[],base:THREE.ShaderMaterial,
  identity?:number,dyes?:readonly number[]) {
  const kay=meshes.find(m=>/^(?:Rogue|Barbarian|Knight|Mage)_Head(?:_Hooded)?$/.test(m.name));
  const key=(model.userData.residentRig as string|undefined)??kay?.name;
  if(!key||key.startsWith('miralan/'))return;
  const body=kay??meshes.find(m=>m instanceof THREE.SkinnedMesh&&
    (key.startsWith('cyber/')?m.name==='Cube009':key.startsWith('platformer/')?m.name==='Head_1':true));
  if(!(body instanceof THREE.SkinnedMesh))return;
  const b=new Sculpt(body);
  if(key.startsWith('animated/')&&(b.index('Head_end')<0||b.index('Foot_L')<0))return;
  const seed=hashAt(identity??1,key);
  const old=/Old|Wizard|Witch/.test(key);
  const female=/Female|Witch/.test(key);
  let coatHair=color('bark');
  const roles=body.geometry.getAttribute('_inkdye');
  if(roles){
    for(let i=0;i<roles.count;i++)if(roles.getX(i)===3){
      coatHair=body.geometry.getAttribute('aColor').getX(i);
      break;
    }
  }
  const hair=rgb(dyes?.[3]??coatHair);
  const tone=dyes?.[5]??color('skinWarm');
  const face:Face={
    seed,old,female,
    skin:/Goblin/.test(key)?0x96a773:/Zombie/.test(key)?0x83a599:
      tone===color('skinDeep')?0xb77656:tone===color('skinLight')?0xffd4b7:0xf2b18c,
    hair:old?mix(hair,0xe3d5ba,.69):mix(hair,0x1d1426,.27),
    accent:dyes?rgb(dyes[2]!):[0x328887,0xc14836,0x557192][seed%3]!,
    iris:palette[seed%palette.length]!,
  };
  const pose=new THREE.Vector3();
  const mat=new THREE.ShaderMaterial({
    vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,
    side:THREE.DoubleSide,defines:{...base.defines,SCULPT:''},uniforms:{...base.uniforms,uExpression:{value:pose}},
  });
  base.addEventListener('dispose',()=>mat.dispose());
  if(kay)kayFace(b,face);
  else if(key.startsWith('animated/'))village(b,key,face,mat,dyes);
  else if(key.startsWith('rpg/'))rpgHead(b,key,face,model);
  else travellerFace(b,key,face);
  if(!b.count)return;
  const suit=new THREE.SkinnedMesh(b.build(),mat);
  suit.name='Resident_Detail';
  suit.bind(body.skeleton,new THREE.Matrix4());
  meshes.push(suit);
  model.add(suit);
  return expression(pose,seed);
}
