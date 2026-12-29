import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

// Closed bands can follow a changing horizontal section or be suspended
// in free space. Use cylindrical coordinates with the seam behind.
export function braid(g,fn,radius,skin,color,opt={}){
 const n=opt.steps??36;
 const path=Array.from({length:n+1},(_,i)=>{
    const t=tau*(i/n-.5);
    return [...fn(t).toArray(),typeof radius==='function'?radius(t):radius];
 });
 cord(g,path,skin,color,{slot:metal,n:6,steps:n,cap:false,axis:axisY,...opt});
}
export function band(g,fn,tone,skin,options={}){
 const slot=options.slot??cloth;
 loft(g,options.steps??6,options.n??46,t=>{
    const center=fn(t,0).add(fn(t,Math.PI)).multiplyScalar(.5);
    return {center,rim:a=>{
       const point=fn(t,a);
       const color=typeof tone==='function'?tone(t,a):tone;
       return {point,color,skin:typeof skin==='function'?skin(point,t,a):skin,uv:[t,a],finish:[slot,1]};
    }};
 },false);
 const r=options.r??.008;
 if(!r)return;
 for(const end of [0,1])braid(g,a=>fn(end,a),r,skin,options.trim??gold,{slot:options.edge??metal,n:5,steps:46});
}
export function fringe(g,p,j,h=.23,shade=wine,trim=honey){
 const at=xyz(p);
 const path=(path)=>path.map(([x,y,z,r])=>[at.x+x*h,at.y+y*h,at.z+z*h,r*h]);
 cord(g,path([[0,0,0,.018],[0,-.11,.009,.024],[0,-.36,.018,.02]]),j,gold,{n:6,steps:5});
 sphere(g,at.clone().addScaledVector(axisY,-.215*h),.113*h,j,trim,{n:9,steps:6,slot:glaze});
 const silk=[[0,-.314,.02,.071],[0,-.46,.039,.078],[0,-.711,.076,.13],[0,-.941,.189,.168],[0,-.985,.186,.013]];
 cord(g,path(silk),j,u=>dye(shade,rose,u),{slot:fur,n:11,steps:8});
 for(let i=0;i<6;i++){
   const a=tau*i/6;
   const thread=silk.slice(0,-1).map(([x,y,z,r],k)=>[x+cos(a)*r,y-.024*k*sin(a*2),z+sin(a)*r,.012+.01*k]);
   cord(g,path(thread),j,i%3===1?gold:shade,{slot:i%3===1?metal:fur,n:5,steps:7});
 }
 loopRing(g,at.clone().add(new V(0,-.411*h,.029*h)),axisY,.091*h,h*.026,j,trim,{m:10,n:5});
}
export function crescent(g,at,normal,r,bind,shade=honey,opts={}){
 const n=xyz(normal).normalize(),origin=xyz(at);
 const right=axisY.clone().cross(n).normalize().applyAxisAngle(n,opts.tilt??0);
 const up=n.clone().cross(right);
 const rows=Array.from({length:17},(_,i)=>{
    const t=i/16,a=4.227*(t-.5),w=.013+.297*sin(3.14159*t)**1.222;
    const pt=origin.clone().addScaledVector(right,r*sin(a)).addScaledVector(up,-r*cos(a));
    return [...pt.toArray(),w*r*.66,w*r];
 });
 cord(g,rows,bind,shade,{slot:metal,axis:n,n:8,steps:18});
}
