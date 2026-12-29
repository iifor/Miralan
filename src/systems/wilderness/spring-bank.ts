// Keep the coloured relief, silhouettes at dusk and the marks on the paper
// in the same frame. Ground is sampled only while mounting a spring.
import * as THREE from 'three';
import {color,MAX_COLORS} from '@/content/palette';
import {INK_RUNS,SPRING_FLOWERS,SPRING_STONES,springDetail as roll,springFlower,springRun,springStone} from '@/content/spring';
import {ALWAYS_COLOR,GeometryBuilder} from '@/engine/render/geometry-builder';
import {WELL_POOL_RADIUS as R, type InkWell} from '@/world/wilderness/ink-wells';
import {place} from './plant-geometry';
import {meadowFlower} from './meadow-flower';
import {BOULDER,PEBBLE} from './stone-shape';

export type SpringLook='seeping'|'clear'|'dry';
type Terrain=(x:number,z:number)=>number;
const TAU=Math.PI*2;
const UP={x:0,y:1,z:0};
const WATER=new THREE.CircleGeometry(R,48).rotateX(-Math.PI/2);
const PAD=new THREE.CircleGeometry(1,16,.18,TAU-.34).rotateX(-Math.PI/2);
const BRUSH=new THREE.CircleGeometry(1,10).rotateX(-Math.PI/2);
const PETAL=new THREE.SphereGeometry(1,7,4);
const stem=meadowFlower(8);
export const BLOOMS = [color('pink'), color('yellow'), color('sky'), color('cream'), color('red')];
const hues=BLOOMS.map(pigment=>Array.from(stem.getAttribute('aColor').array,v=>v>=2*MAX_COLORS?v+pigment:v));

export function springLevel(w:InkWell,height:Terrain) {
  let level=w.y;
  for(let k=0;k<12;k++) {
    const a=k*TAU/12;
    level=Math.max(level,height(w.x+R*Math.cos(a),w.z+R*Math.sin(a)));
  }
  return level+.036;
}

export function bankStone(w:InkWell,i:number,level:number,height:Terrain){
  const {a,size}=springStone(w.seed,i);
  const x=w.x+Math.cos(a)*(R+size*.3), z=w.z+Math.sin(a)*(R+size*.3);
  const turn=new THREE.Euler(roll(w.seed,i+40),roll(w.seed,i+60)*6,0);
  return {a,size,x,y:Math.max(height(x,z)+size*.2,level-.03),z,turn};
}

function shore(g:GeometryBuilder,w:InkWell,level:number,height:Terrain,look:SpringLook){
  const wet=look==='seeping';
  const edge=(i:number)=>{
    const a=TAU*(i%48)/48;
    const dx=Math.cos(a),dz=Math.sin(a);
    const at=(r:number,y:number)=>({x:w.x+dx*r,y,z:w.z+dz*r});
    const foot=at(R+.28+.18*roll(w.seed,210+i%48),0);
    foot.y=height(foot.x,foot.z)-.12;
    const lip=at(R+.06,level+.02+.04*roll(w.seed,270+i%48));
    return [at(R-.16-.09*Math.sin(a*5),level+.009),at(R-.026,level+.018),lip,foot] as const;
  };
  let a=edge(0);
  for(let i=1;i<=48;i++){
    const b=edge(i);
    g.quad(a[0],b[0],b[1],a[1],UP,color(wet?'ink':look==='clear'?'teal':'sand'));
    g.quad(a[1],b[1],b[2],a[2],UP,color(wet?'charcoal':'sand'));
    g.quad(a[2],b[2],b[3],a[3],UP,color(wet?'slateTile':'rock'));
    a=b;
  }
  // A few smooth pebbles sit between the larger datum stones. The rim
  // closes the daylight gap on the downhill side of a sloping meadow.
  for(let i=0;i<SPRING_STONES;i++) {
    const {x,y,z,a,size,turn}=bankStone(w,i,level,height);
    const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(turn),
      new THREE.Vector3(size*1.2,size*.8,size));
    g.meshSmooth(BOULDER,m,color(wet?'charcoal':'rock'));
    for(let j=0;j<2;j++) {
      const angle=a+.2+.12*j;
      const r=R+.13-.17*j;
      const s=.07+.11*roll(w.seed,320+i*2+j);
      g.meshSmooth(PEBBLE,place([w.x+Math.cos(angle)*r,level+.022,w.z+Math.sin(angle)*r],[0,-a,.13],[s,.65*s,s*1.27]),color(wet?'charcoal':j?'slateTile':'stone'));
    }
  }
}

function bed(g:GeometryBuilder,w:InkWell,level:number,height:Terrain,dry:boolean) {
  // A brush stroke follows the actual hillside, breaking off in a few
  // smaller drops. This also keeps ink from floating over a steep bank.
  for(let i=0;i<INK_RUNS;i++) {
    const {a,reach}=springRun(w.seed,i);
    const line=(t:number,side:number)=>{
      const d=dry?t*R*.93:R+t*reach;
      const off=(dry?.025:.56)*(1.08-t)*side+.075*Math.sin(t*(dry?24:10)+i);
      const x=w.x+Math.cos(a)*d-Math.sin(a)*off,z=w.z+Math.sin(a)*d+Math.cos(a)*off;
      return {x,y:dry?level+.026:height(x,z)+.049,z};
    };
    for(let k=0;k<14;k++){
      const lo=k/14,hi=(k+1)/14;
      g.quad(line(lo,-1),line(lo,1),line(hi,1),line(hi,-1),UP,color(dry?'bark':'ink'),ALWAYS_COLOR);
    }
    if(!dry)for(let k=0;k<3;k++){
      const p=line(.82+.115*k,(i%2?1:-1)*(2+k));
      g.meshSmooth(BRUSH,place([p.x,p.y,p.z],[0,-a,0],[.24-.07*k,1,.11-.025*k]),color('ink'),ALWAYS_COLOR);
    }
  }
}

function bloom(g:GeometryBuilder,w:InkWell,level:number,height:Terrain){
  for(let i=0;i<SPRING_FLOWERS;i++) {
    const {a,reach}=springFlower(w.seed,i);
    const x=w.x+Math.cos(a)*(R+reach),z=w.z+Math.sin(a)*(R+reach);
    const size=1.42+.75*roll(w.seed,i+370);
    const m=place([x,height(x,z)-.02,z],[0,a,0],[size,.45+.26*roll(w.seed,i+410),size]);
    g.meshSmooth(stem,m,0,ALWAYS_COLOR,hues[i%hues.length]);
  }
  // Wedges of sky in the leaves show which way the water is running.
  for(let i=0;i<3;i++) {
    const a=TAU*roll(w.seed,14)+i*2.36;
    for(let j=0;j<=i+1;j++) {
      const t=a+j*.245, d=j%2?1.32:1.09;
      const x=w.x+Math.cos(t)*d,z=w.z+Math.sin(t)*d;
      const s=.105+.146*roll(w.seed,460+i*7+j);
      const y=level+.028+.006*j;
      g.meshSmooth(PAD,place([x,y,z],[.036,-t-.14,-.052],[s,1,s*.91]),color(j%2?'green':'cedar'),ALWAYS_COLOR);
      if(i!==1 || j!==0)continue;
      for(let k=0;k<12;k++) {
        const yaw=k*Math.PI/3+(k>=6?.48:0);
        const r=k<6?.095:.053;
        const pose=place([x+Math.cos(yaw)*r,y+.063,z+Math.sin(yaw)*r],[0,-yaw,k<6?.45:1.17],[.108,.027,.041]);
        g.meshSmooth(PETAL,pose,color(k<6?'pink':'cream'),ALWAYS_COLOR);
      }
      g.meshSmooth(PETAL,place([x,y+.145,z],[0,0,0],[.044,.03,.044]),color('yellow'),ALWAYS_COLOR);
    }
  }
}

export function buildWell(w:InkWell,look:SpringLook,height:Terrain) {
  const g=new GeometryBuilder();
  const level=springLevel(w,height);
  const pigment=color(look==='seeping'?'ink':look==='clear'?'water':'rock');
  g.meshSmooth(WATER,new THREE.Matrix4().makeTranslation(w.x,level,w.z),pigment,ALWAYS_COLOR);
  shore(g,w,level,height,look);
  if(look==='clear')bloom(g,w,level,height);
  else bed(g,w,level,height,look==='dry');
  // Float32 world coordinates can lose 12.5 cm in the far charts. Keep
  // petals, veins and shoreline in local space down to the millimetre.
  return g.build(w);
}
