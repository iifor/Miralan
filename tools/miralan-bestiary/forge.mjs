// The game rotates a wild actor by PI. Model in a +Z-facing frame and
// keep the origin at the paw plane. No per-actor world-space offsets.
export * from '../miralan-herd/carve.mjs';
export {rotate,arc,pulse,loop,Q} from '../miralan-fauna/rig.mjs';
export {silk,stations,petal} from '../miralan-fauna/veils.mjs';
export {random} from '../miralan-fauna/charm.mjs';
import {Fauna} from '../miralan-fauna/rig.mjs';
import {V,xyz,axisY,axisX,sweep,bead,loft,spline,rgb,mix,sat,dye,wash,smooth,weights,cos,sin,abs,max,min,tau} from '../miralan-herd/carve.mjs';
import {rim,setting} from '../miralan-fauna/charm.mjs';
import {feather} from '../miralan-fauna/wings.mjs';
import {clocks,short,kindOf} from './roster.mjs';

export const body='Body',head='Head';
export const ink=rgb(0x171631),black=rgb(0x0e0b1d),night=rgb(0x202747),slate=rgb(0x414d75),
  kohl=rgb(0x1a1021),coal=rgb(0x301b31),plum=rgb(0x653458),smoke=rgb(0x696481),
  wine=rgb(0x91314a),rose=rgb(0xe24345),copper=rgb(0xb26830),gold=rgb(0xf1aa39),
  honey=rgb(0xffdc85),bone=rgb(0xffedd2),deep=rgb(0x163953),tide=rgb(0x126278),
  jade=rgb(0x1db2ab),mist=rgb(0x88eee1),ice=rgb(0xe6ffff),irisGold=rgb(0xffb43b);

export const lacquer=64,fur=65,vane=66,metal=67,ivory=68,dark=69,glow=70,orb=71,slit=72,bar=73,glass=74,
  accent=75,cloth=76,scale=77,glaze=78,pearl=79;
export const mirror=(rows,s)=>rows.map(([x,...p])=>[x*s,...p]);
export const cord=(g,rows,skin,tone,opt={})=>sweep(g,rows,skin,tone,{n:7,steps:max(6,(rows.length-1)*3),slot:metal,...opt});
export const loopRing=(g,at,axis,r,w,bind,tone=gold,opt={})=>rim(g,at,axis,r,w,bind,tone,{slot:metal,n:6,m:19,...opt});
export const sphere=(g,at,r,bind,color=gold,opt={})=>bead(g,at,r,r,r,bind,color,{slot:metal,steps:7,n:11,...opt});
export const quill=(g,rows,normal,skin,paint,opt={})=>feather(g,rows,normal,skin,paint,{n:8,steps:10,slot:vane,...opt});

export function cab(g,at,axis,rx,ry,d,bind,tone=jade,opt={}){
  const n=xyz(axis).normalize(),origin=xyz(at);
  const right=(abs(n.y)>.91?new V(0,0,1):axisY).clone().cross(n).normalize(),up=n.clone().cross(right);
  const slot=opt.slot??glaze;
  bead(g,origin,rx,ry,d,bind,(t,a)=>wash(tone,.74+.39*t+.044*cos(4*a)),{right,up,slot,n:opt.n??14,steps:9});
  if(opt.rim===false)return;
  loopRing(g,at,n,ry,opt.rim??min(rx,ry)*.182,bind,opt.trim??gold,{ellipse:rx/ry});
}

export function animal(key,origin=[0,0,0]){
  const b=new Fauna(key.split('/').pop(),origin);
  b.extras={inkForm:1};
  b.key=key;
  b.powers=kindOf(key);
  return b;
}
export function act(b,motion,n=32){
  for(const [label,duration] of Object.entries(clocks[b.key])){
    const name=short(label);
    const steps=typeof n==='function'?n(name,duration):max(n,Math.ceil(duration*n));
    b.add(label,duration,steps,(frame,u,w)=>motion(frame,name,u,w,duration));
    b.clips.at(-1).seconds=duration;
  }
}
