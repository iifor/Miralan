import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

// Continue the upper lid along the outside of the cheek. Its apex is a
// little above the centre so the lower edge can catch the sky.
export function lens(g,at,axis,w,h,d,bind=head,opt={}){
  const n=xyz(axis).normalize(),q=xyz(at);
  const right=axisY.clone().cross(n).normalize().applyAxisAngle(n,opt.tilt??0);
  const up=n.clone().cross(right);
  const pt=(x,y,z)=>q.clone().addScaledVector(right,x*w).addScaledVector(up,y*h).addScaledVector(n,z*d);
  const rim=opt.rim??.17;
  const style=opt.style??slit;
  const tone=opt.color??irisGold;
  if(rim>0){
    const center=pt(0,0,-.331);
    bead(g,center,w*(1+rim),h*(1+rim),d*.967,bind,(u,a)=>dye(opt.liner??night,kohl,.55+.406*u),
      {n:20,steps:13,right,up,slot:dark});
  }
  loft(g,opt.steps??16,opt.n??24,u=>{
    const a=3.102*(u-.5),y=sin(a);
    const center=pt(0,y,0);
    return {center,rim:f=>{
      const x=cos(a)*cos(f),z=cos(a)*sin(f);
      const point=pt(x,y+(opt.arch??.061)*x*x,z);
      return {point,color:tone,skin:bind,uv:[x,y],finish:[style,z>=0?1:-1]};
    }};
  });
  if(opt.brow!==false){
    const rows=Array.from({length:11},(_,i)=>{
      const a=.144+(2.889*i)/10,x=cos(a),y=sin(a);
      const p=pt(x*1.091,y*1.063,.032);
      return [...p.toArray(),w*(.034+.136*y)];
    });
    cord(g,rows,bind,opt.brow??kohl,{slot:opt.gilded?metal:dark,steps:12,n:6,axis:n});
  }
  return pt;
}


export function faceLens(face,x,y,w,h,opt={}){
 const p=face.at(x,y,opt.inset??.016);
 const axis=face.normal(x,y);
 return lens(face.g,p,axis,w,h,opt.depth??w*.487,opt.bind??head,opt);
}
export function ruby(g,p,w,j=head,color=rose){
 cab(g,p,[0,.41,.928],w*.74,w,w*.43,j,color,{rim:w*.145,slot:glaze});
}
