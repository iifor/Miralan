import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

// Inset mouth follows the surface of the cheek, even out to the corners.
// Raise the lips just enough to hold an independent row of fangs.
export function gape(f,c,width,top,bottom,opt={}){
  const {g}=f;
  const coord=(t,s)=>{
    const x=2*t-1;
    const y=typeof c==='function'?c(x):c;
    const up=typeof top==='function'?top(x):top;
    const down=typeof bottom==='function'?bottom(x):bottom;
    const arc=max(.001,1-x*x)**(opt.curl??.66);
    return [x*width,y+arc*mix(-down,up,s)];
  };
  const at=(t,s,rise=0)=>{
    const [x,y]=coord(t,s);
    return f.at(x,y,(opt.inset??.007)+rise);
  };
  const bind=opt.bind??(q=>f.bind(q.y));
  silk(g,at,(t,s)=>dye(opt.fauces??black,opt.gum??wine,.62*smooth(.422,0,s)),(_,__,p)=>typeof bind==='string'?bind:bind(p),
      {u:27,v:11,rim:0,slot:dark});
  for(const lower of [0,1]){
    const path=Array.from({length:21},(_,i)=>{
      const t=i/20,v=(.31+.69*sin(t*3.14159))*(opt.rim??.021);
      return [...at(t,1-lower).toArray(),v];
    });
    cord(g,path,bind,lower?opt.lip??plum:opt.top??kohl,{axis:axisZ,n:7,steps:24,slot:opt.slot??lacquer});
    const teeth=lower?opt.lower:opt.upper;
    for(const [t,l,w=l*.207,hook=0] of teeth??[]){
      const p=at(t,1-lower,.003),k=lower?1:-1;
      const point=(t,v,h,r)=>{
        const x=p.x+hook*v,y=p.y+k*l*t;
        return [x,y,f.at(x,y,(opt.inset??.007)+h).z,r];
      };
      const rows=[point(0,0,.004,w),point(.322,.081,.031,w*.814),
        point(.689,.345,.046,w*.49),point(1,1,.041,.001)];
      cord(g,rows,bind,(u)=>dye(honey,bone,smooth(.0,.539,u)),{slot:ivory,n:8,steps:7,axis:axisX});
    }
  }
  return at;
}
export function fangs(pairs){
  return pairs.flatMap(([t,l,w,bend=0])=>[[t,l,w,bend],[1-t,l,w,-bend]]);
}

// Rays share the membrane's stations and weights. Their fan can be used
// on oblique gill covers, dorsal fins and the margins of an ear.
export function webbed(g,spread,skin,opt={}){
  const count=opt.rays??6,edge=opt.edge??honey,dyeA=opt.base??deep,dyeB=opt.light??jade;
  const at=(t,s)=>spread(t,s,cos(tau*count*s));
  const bind=(t,s,p)=>typeof skin==='string'?skin:skin(t,s,p);
  silk(g,at,(t,s)=>dye(dye(dyeA,dyeB,smooth(.041,.78,t)),edge,.645*smooth(.897,1,t)),
       bind,{u:opt.steps??10,v:count*4,rim:0,slot:opt.slot??cloth});
  for(let i=0;i<=count;i++){
    const s=i/count;
    const rows=Array.from({length:8},(_,k)=>{
      const t=k/7;
      return [...at(t,s).toArray(),(opt.r??.008)*(.291+.744*(1-t))];
    });
    cord(g,rows,(p,t)=>bind(t,s,p),(u)=>dye(opt.rib??copper,edge,u),{steps:9,axis:opt.axis??axisY,n:5,slot:opt.ray??metal});
  }
}
