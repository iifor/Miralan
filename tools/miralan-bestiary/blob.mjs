// The small ink spirits are made of one springy drop. They bound by
// compressing the skirt at its point of contact with the earth.
import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {faceLens,lens,ruby} from './eyes.mjs';
import {cat,fish,cyclops,wizard} from './mini.mjs';

import {roundBird} from './beaks.mjs';
import {toadstool,melon,jelly} from './bloom.mjs';
import {dogMask,snowMask,tuskMask} from './masks.mjs';
import {guestMask,ninjaMask} from './masks.mjs';
const forms={
  Ninja:[.449,.403,.854,ink,slate,ninjaMask],
  Alien:[.393,.366,.772,tide,jade,guestMask],
  Dog:[.428,.391,.843,ink,coal,dogMask],
  Yeti:[.461,.417,.875,smoke,ice,snowMask],
  Orc:[.463,.416,.832,deep,jade,tuskMask],
  Cactoro:[.418,.389,.857,tide,jade,melon],
  PinkBlob:[.447,.399,.809,plum,rose,jelly],
  Mushnub:[.354,.349,.747,ink,slate,toadstool],
  Mushnub_Evolved:[.379,.353,.719,ink,slate,toadstool],
  Birb:[.429,.376,.883,ink,honey,roundBird],
  Chicken:[.417,.389,.829,night,tide,roundBird],
  Pigeon:[.422,.393,.864,night,plum,roundBird],
  Cat:[.454,.409,.879,night,slate,cat],
  Fish:[.478,.494,.862,deep,tide,fish],
  GreenBlob:[.434,.389,.864,deep,jade,cyclops],
  GreenSpikyBlob:[.489,.403,.816,petrol(),tide,cyclops],
  Wizard:[.438,.397,.779,ink,plum,wizard],
};
function petrol(){return rgb(0x163859)}

export function drop(b,opts){
  const {g}=b,{w,d,h,base,light}=opts;
  const rows=opts.rows??[[0,.218,.176,.008],[.015,.644,.617,.017],
    [.104,.936,.91,.022],[.252,.998,1,.019],[.475,.949,.952,.001],
    [.704,.839,.815,-.026],[.894,.599,.566,-.047],[.982,.307,.286,-.048],[1,.014,.016,-.027]];
  const section=u=>{
    const [y,xr,zr,z]=spline(rows,u);
    return [max(0,y*h),w*xr,d*zr,z];
  };
  const bind=y=>weights(body,head,smooth(.08,.365,y/h));
  const slice=y=>{
    let lo=0,hi=1;
    for(let k=0;k<16;k++){
      const m=(lo+hi)*.5;
      if(section(m)[0]<y)lo=m;else hi=m;
    }
    return section(.5*(lo+hi));
  };
  const at=(x,y,rise=0)=>{
    const [,width,depth,z]=slice(y);
    const l=x/width;
    const face=depth*Math.sqrt(max(.001,1-l*l));
    return new V(x,y,z+face+rise);
  };
  const normal=(x,y)=>{
    const across=at(x+.005,y).sub(at(x-.005,y)),up=at(x,y+.005).sub(at(x,y-.005));
    return across.cross(up).normalize();
  };
  const stroke=(guide,tone,opt={})=>{
    const path=guide.map(([x,y,rise,r])=>[...at(x,y,rise).toArray(),r]);
    cord(g,path,opt.bind??(p=>bind(p.y)),tone,{slot:metal,n:6,axis:axisZ,...opt});
  };
  loft(g,35,44,u=>{
    const [y,xr,zr,z]=section(u);
    return {center:new V(0,y,z),rim:a=>{
      const x=cos(a),v=sin(a),f=y/h;
      const point=new V(x*xr,y,z+v*zr);
      const weight=smooth(0,.814,f)*(.441+.133*cos(3*a-.341));
      const color=opts.paint?.(x,f,v,point)??dye(base,light,weight);
      return {point,color: wash(color,.773+.279*smooth(.013,.236,f)),skin:bind(y),uv:[f,v],finish:[opts.slot??lacquer,x]};
    }}
  });
  return {g,at,normal,stroke,bind,section,slice,h,w,d};
}

function pulseDrop(b){
 const motion=(f,name,t,w)=>{
   const walk=name==='Walk',run=name==='Run',hit=name==='Hit',attack=name==='Attack';
   const jump=name==='Jump',death=name==='Death';
   const moving=walk||run||jump;
   const lift=moving?arc(t,.112,.461,.483,.814):0;
   const set=moving?pulse(t,.119,.112)+.877*pulse(t,.831,.166):0;
   const hitAt=b.powers==='spit'?.45:.55;
   const prep=attack?arc(t,0,hitAt*.443,hitAt*.516,hitAt*.938):0;
   const bite=attack?arc(t,hitAt*.489,hitAt,hitAt+.047,.964):0;
   const pain=hit?arc(t,0,.161,.26,.946):0,fall=death?smooth(.067,1,t):0;
   const idle=name==='Idle',breath=idle?cos(w):0;
   const amount=.126*lift-.16*set-.161*prep+.111*bite-.095*pain-.344*fall+.037*breath;
   const stretch=1+amount,spread=1/Math.sqrt(stretch);
   const y=lift*(jump?.291:run?.204:.134)+bite*(b.powers==='spit'?.074:.079)+pain*.018;
   const fore=.194*bite-.069*prep-.071*pain;
   f.offset(body,0,y,fore);
   f.size(body,spread,stretch,spread);
   f.spin(head,.109*lift-.159*prep+.206*bite-.093*pain+.104*fall,
      .101*breath-.147*pain+.061*lift,.103*sin(w)*lift+.048*breath-.178*pain+.117*fall);
   const shut=idle?max(pulse(t,.44,.053),.68*pulse(t,.559,.024)):max(.377*prep,.967*pain,fall);
   f.size('Lids',1,max(.02,1-.989*shut)/stretch,1);
   const swing=.083*sin(w-.63)+.168*lift-.138*set-.266*prep+.211*bite+.279*pain-.099*fall;
   for(const fn of b.secondary)fn(f,{t,w,idle,lift,set,prep,bite,pain,fall,swing,moving});
 };
 act(b,motion,32);
}
export function makeBlob(key){
  const b=animal(key),profile=forms[b.id];
  if(!profile)throw Error(key);
  const [w,d,h,base,light,form]=profile;
  b.joint(head,[0,.381*h,.051],body);
  b.extras.stride=1.089;
  b.secondary=[];
  b.params={w,h,d,base,light};
  form(b,opts=>drop(b,{...b.params,...opts}));
  pulseDrop(b);
  return b;
}
