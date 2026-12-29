import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,pearl,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {gape,fangs} from './features.mjs';
import {lens,faceLens,ruby} from './eyes.mjs';
import {braid,band,fringe,crescent} from './insignia.mjs';

export function blossom(g,anchor,dir,r,j,opt={}){
 const n=xyz(dir).normalize(),o=xyz(anchor);
 const right=n.clone().cross(abs(n.z)<.87?axisZ:axisX).normalize(),side=n.clone().cross(right);
 const at=(x,y,z)=>o.clone().addScaledVector(right,r*x).addScaledVector(n,r*y).addScaledVector(side,r*z);
 const a=opt.base??rose,b=opt.tip??honey;
 for(let layer=0;layer<2;layer++){
   const count=(opt.count??8)-layer*2;
   for(let i=0;i<count;i++){
     const angle=tau*(i+.37*layer)/count;
     const y=(layer?.876:.457)+.13*sin(i*2.367);
     const d=(layer?.653:.944)+.07*sin(4.31*i);
     const curl=r*(layer?.23:.17);
     const guide=at(d*cos(angle),y,d*sin(angle));
     petal(g,o,guide.sub(o),r*(layer?.293:.344),j,a,b,{normal:n,curl,rim:bone,slot:cloth});
   }
 }
 sphere(g,at(0,.491,0),r*.319,j,gold,{slot:glaze,n:11});
 for(let i=0;i<9;i++){
    const angle=i*2.4,l=.264*Math.sqrt(i/8);
    const p=at(l*cos(angle),.857+.091*sin(2.13*i),l*sin(angle));
    const q=p.clone().addScaledVector(n,-.347*r);
    cord(g,[[...q.toArray(),.041*r],[...p.toArray(),.018*r]],j,honey,{n:4,steps:2});
    sphere(g,p,r*.061,j,honey,{n:6,steps:4,slot:glow});
 }
}
export function thorn(g,at,dir,r,j,opt={}){
 const n=xyz(dir).normalize(),base=xyz(at),width=opt.r??r*.241;
 const p=(u,s)=>[...base.clone().addScaledVector(n,r*u).toArray(),s*width];
 cord(g,[p(-.226,1.017),p(.033,1),p(.419,.51),p(1,.026)],j,(t)=>dye(opt.start??copper,opt.tip??bone,smooth(.018,.669,t)),
  {slot:opt.slot??ivory,n:opt.n??6,steps:opt.steps??4});
}
export function prickles(g,at,dir,r,j,n=3){
 const normal=xyz(dir).normalize();
 const right=normal.clone().cross(abs(normal.z)>.919?axisX:axisZ).normalize();
 const up=normal.clone().cross(right);
 sphere(g,at,.178*r,j,honey,{n:7,steps:4,slot:fur});
 for(let i=0;i<n;i++){
   const a=tau*i/n;
   const v=normal.clone().addScaledVector(right,.626*cos(a)).addScaledVector(up,.512*sin(a));
   thorn(g,at,v,(i?.674:1)*r,j,{r:.089*r,n:4,steps:3,tip:honey});
 }
}
export function melon(b,make){
 const {g}=b;
 const f=make({paint:(x,y,z)=>{
   const a=Math.atan2(x,z),rib=.5+.5*cos(12*a);
   return dye(dye(deep,jade,.19+.619*mix(y,rib,.562)),rgb(0xc7db68),.786*y**3);
 }});
 const hat=b.joint('Blossom',[.048,.774,-.044],head);
 blossom(g,[.048,.807,-.044],[.168,.977,.264],.236,hat,{tip:rgb(0xffc928),base:copper});
 for(let i=0;i<12;i++)for(let k=0;k<5;k++){
    const a=tau*i/12,y=.259+.121*k+.031*cos(a*5);
    if(cos(a)>.47&&(k<4||cos(a)>.861))continue;
    const [,rx,rz,z]=f.slice(y);
    const v=new V(sin(a),.136*(k-1),cos(a));
    prickles(g,[rx*sin(a),y,z+rz*cos(a)],v,.089+.014*sin(i*5+k),f.bind(y));
 }
 for(const s of sides){
    faceLens(f,s*.176,.439,.097,.096,{style:bar,brow:gold,depth:.042,gilded:true});
    f.stroke(mirror([[.068,.571,.006,.003],[.121,.611,.011,.015],[.211,.617,.011,.019],[.286,.591,.009,.003]],s),deep,{slot:fur});
    const joint=b.joint('Pad'+s,[.343*s,.347,.02],head);
    const high=s===1;
    const rows=high?[[.353,.352,.007,.047,.053],[.495,.471,.016,.121,.066],[.532,.637,.043,.13,.074],
       [.557,.753,.017,.077,.049],[.566,.796,-.011,.01,.006]]:
     [[.341,.351,.022,.046,.051],[.486,.398,.041,.098,.066],[.583,.503,.088,.124,.086],
       [.633,.599,.097,.084,.06],[.672,.631,.086,.009,.013]];
    cord(g,mirror(rows,s),joint,(u,a)=>dye(tide,jade,u*.656+.244*sin(a)),{slot:lacquer,n:14,steps:12,axis:axisX});
    for(let i=1;i<4;i++){
       const [x,y,z,w,d]=rows[i];
       const p=[x*s,y,z+d];
       prickles(g,p,axisZ,.073,joint,3);
       prickles(g,[s*(x+w*.904),y-w*.231,z],[s,.26,.12],.079,joint,2);
    }
    b.secondary.push((a,{swing,w})=>a.spin(joint,-.266*swing,.084*sin(2*w+.74*s),s*(.206*swing+.113*sin(w-.616))));
 }
 gape(f,x=>.261-.012*x*x,.116,.033,.043,{lip:tide,top:tide,rim:.017,upper:fangs([[.147,.041,.009,.004]])});
 b.secondary.push((a,{swing,w})=>a.spin(hat,.382*swing,0,.21*swing+.127*cos(w)));
}

export function jelly(b,make){
 const {g}=b;
 const blush=rgb(0xfc858c);
 const f=make({slot:pearl,paint:(x,y,z)=>dye(plum,blush,.17+.71*smooth(.01,.95,y)+.211*sin(.56+13*x)*cos(15*y))});
 for(const s of sides){
    faceLens(f,s*.169,.424,.117,.124,{style:orb,liner:wine,depth:.05,brow:plum});
    const brow=[[.109,.621,.018,.005],[.169,.658,.019,.017],[.237,.646,.013,.008]];
    f.stroke(mirror(brow,s),honey,{slot:ivory});
    for(let i=0;i<3;i++)f.stroke(mirror([[.202+i*.04,.285,.007,.003],[.22+i*.04,.311,.008,.011],[.237+i*.04,.334,.004,.003]],s),blush,{slot:ivory});
 }
 const tip=b.joint('Bud',[.004,.728,-.039],head);
 const path=[[0,.678,-.043,.081],[.011,.821,-.054,.054],[.137,.899,-.047,.036],[.253,.917,-.032,.023],[.321,.865,-.009,.013]];
 cord(g,path,tip,u=>dye(wine,gold,u),{slot:lacquer,n:11,steps:15});
 blossom(g,[.286,.888,-.029],[.774,.39,.714],.132,tip,{base:wine,tip:blush,count:6});
 for(let i=0;i<6;i++){
   const a=tau*i/6;
   const rows=[[0,.735,-.044,.044],[.109*sin(a),.801,.101*cos(a)-.047,.061],
      [.204*sin(a),.857,.204*cos(a)-.047,.044],[.278*sin(a),.899,.269*cos(a)-.04,.002]];
   quill(g,rows,axisY,tip,u=>dye(tide,mist,u),{slot:vane,soft:.36});
 }
 for(let i=0;i<10;i++){
    const a=tau*(i+.5)/10;
    const r=.077+.009*sin(3*a);
    const p=new V(.428*sin(a),.124,.387*cos(a)+.018);
    const at=([k,y,d])=>[p.x+k*sin(a),p.y+y,p.z+k*cos(a),r*d];
    const guide=[[-.076,.091,.477],[-.011,.053,.838],[.019,-.006,.946],[.054,-.061,.681],[.086,-.083,.115]];
    cord(g,guide.map(at),p=>f.bind(p.y),u=>dye(wine,blush,.906*u),{slot:pearl,n:12,steps:12,axis:axisY});
 }
 const p=f.at(0,.297,.019);
 cab(g,p,axisZ,.043,.053,.016,head,plum,{rim:.012,trim:wine});
 b.secondary.push((a,{swing,w})=>a.spin(tip,.331*swing,.219*sin(w),.247*swing+.106*sin(w-.346)));
}


// Rolled margin, radiating gills and scattered remnants of the veil.
export function parasol(g,anchor,r,j,opt={}){
 const evolved=opt.evolved??false;
 const h=opt.h??r*(evolved?.594:.686),p=xyz(anchor);
 const shade=opt.shade??(evolved?rose:tide),top=opt.light??(evolved?rgb(0xfe793b):jade);
 const stem=opt.stem??bone;
 const guide=[[.16,.092],[.358,.071],[.801,-.023],[.969,-.068],[1,.031],[.968,.194],[.867,.454],[.662,.768],[.327,.963],[.006,1]];
 const at=(u,a)=>{
   const [w,v]=spline(guide,u);
   const k=w*(1+.023*cos(6*a+.75)+.016*sin(9*a-.726));
   const y=v+(.042*sin(5*a)+.028*cos(3*a))*w*w;
   return new V(p.x+r*k*cos(a)+.081*v*r,p.y+h*y,p.z+r*k*sin(a)-.036*r*v);
 };
 const rnd=random(evolved?8234:457);
 loft(g,24,48,u=>{
   const center=at(u,0).add(at(u,Math.PI)).multiplyScalar(.5);
   return {center,rim:a=>{
     const pt=at(u,a);
     const base=dye(stem,shade,smooth(.351,.413,u));
     const tone=dye(base,top,(.329+.456*u+.171*cos(3*a-.924))*smooth(.417,.893,u));
     return {point:pt,color:tone,skin:j,uv:[u,a],finish:[lacquer,1]};
   }};
 });
 for(let i=0;i<46;i++){
   const a=tau*i/46;
   const rows=[i%2?.174:.091,.232,.341].map((u,k)=>{
      const pt=at(u,a).addScaledVector(axisY,k===0?-r*.008:k===1?-r*.011:.001*r);
      return [...pt.toArray(),r*(k===1?.022:.009),r*(k===1?.047:.014)];
   });
   cord(g,rows,j,k=>dye(opt.gill??rgb(0xb06251),stem,k),{axis:new V(sin(a),0,-cos(a)),n:5,steps:4,slot:ivory});
 }
 for(let i=0;i<(evolved?63:47);i++){
   const u=.482+.468*Math.sqrt((i+.31)/(evolved?63:47));
   const a=i*2.399966+.131*rnd(),q=at(u,a);
   const n=at(u,a+.005).sub(q).cross(at(u+.005,a).sub(q)).normalize();
   if(n.y<0)n.negate();
   const s=r*(.017+.048*rnd());
   const right=axisY.clone().cross(n).normalize();
   const other=n.clone().cross(right);
   bead(g,q,s,.376*s,1.15*s,j,i%3?stem:honey,{slot:ivory,up:n,right,steps:4,n:8});
   if(i%3!==1)for(let k=0;k<(i%4?1:3);k++){
      const theta=rnd()*tau,scale=.211+.43*rnd();
      const point=q.clone().addScaledVector(right,1.2*s*cos(theta)).addScaledVector(other,1.34*s*sin(theta));
      bead(g,point,.94*s*scale,.423*s*scale,s*scale,j,stem,{slot:ivory,up:n,right,steps:3,n:5});
   }
 }
 if(evolved){
   for(let i=0;i<7;i++){
     const a=tau*i/7,p=at(.719,a);
     const n=new V(cos(a),1.368,sin(a)).normalize();
     thorn(g,p,n,r*(.216+.164*rnd()),j,{n:9,steps:8,r:r*.091,tip:honey,start:wine});
     loopRing(g,p.clone().addScaledVector(n,r*.014),n,.096*r,.011*r,j,gold,{n:5,m:11});
   }
 }
}
export function toadstool(b,make){
 const {g}=b;
 const evolved=b.id==='Mushnub_Evolved';
 const f=make({slot:fur,paint:(x,y,z)=>{
    const stalk=dye(deep,slate,.417+.236*cos(18*x-.277*z)+.32*y);
    return dye(ink,stalk,.87*smooth(0,.302,y));
 }});
 const cap=b.joint('Cap',[0,.583,-.029],head);
 parasol(g,[0,.616,-.029],evolved?.54:.478,cap,{evolved});
 for(const s of sides){
    faceLens(f,.141*s,.39,evolved?.101:.091,evolved?.069:.105,
       {style:evolved?slit:orb,tilt:s*(evolved?.343:-.132),depth:.048,brow:evolved?gold:black,gilded:evolved});
    if(evolved){
       f.stroke(mirror([[.069,.466,.009,.005],[.135,.504,.017,.022],[.248,.533,.007,.003]],s),honey,{slot:ivory});
    }
    for(let i=0;i<3;i++){
       const p=f.at(s*(.181+.044*i),.284+.027*i,.006);
       bead(g,p,.018,.014,.014,head,evolved?rose:mist,{slot:glaze,n:8,steps:5});
    }
 }
 if(evolved){
   gape(f,x=>.211+.043*x*x,.148,.038,.062,{upper:fangs([[.229,.069,.017,.008],[.416,.049,.009,.003]]),
     lower:fangs([[.093,.068,.014,.003],[.304,.044,.011,.002]]),rim:.012});
 }else{
   f.stroke([[-.061,.234,.009,.002],[-.03,.221,.007,.008],[.024,.224,.007,.008],[.051,.256,.008,.002]],black,{slot:dark});
 }
 for(let i=0;i<13;i++){
    const a=(.171+.658*i/12)*tau;
    const y=.123+.043*sin(4.934*i);
    const [,rx,rz,z]=f.slice(y);
    const r=.043+.017*cos(i*2.276);
    const p=new V(rx*sin(a),y,z+rz*cos(a));
    bead(g,p,r,r*1.087,r,q=>f.bind(q.y),u=>dye(evolved?plum:deep,evolved?rose:jade,u),{n:9,steps:7,slot:pearl});
    sphere(g,p.clone().addScaledVector(axisY,r),.283*r,f.bind(y+r),mist,{n:6,steps:4,slot:glow});
 }
 b.secondary.push((a,{swing,w})=>a.spin(cap,.197*swing-.028,.116*cos(w-.544),.149*swing-.053));
}
