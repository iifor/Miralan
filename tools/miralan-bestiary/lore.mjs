import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {lens,faceLens,ruby} from './eyes.mjs';
import {braid,band,fringe,crescent} from './insignia.mjs';
import {gape,fangs} from './features.mjs';

export function pointedCap(b,joint,anchor,sz,opt={}){
 const {g}=b;
 const o=xyz(anchor),at=(x,y,z)=>o.clone().addScaledVector(new V(x,y,z),sz);
 const rows=path=>path.map(([x,y,z,r,r2=r])=>[...at(x,y,z).toArray(),r*sz,r2*sz]);
 const shell=opt.shell??night,light=opt.light??plum;
 const rim=(t,a)=>{
   const r=.238+.368*t;
   const y=.031*sin(3.14*t)+t*(.043*sin(a*2+.21)+.056*cos(3*a+.72))+.061*t**4-.046*t*cos(a);
   return at(r*sin(a)*(1+.073*t*cos(2*a)),y,r*.947*cos(a));
 };
 band(g,rim,(u,a)=>dye(shell,light,.169+.221*u+.147*sin(9*a+2*u)),joint,{steps:13,n:56,r:0,slot:cloth});
 for(const t of [.873,.939,1])braid(g,a=>rim(t,a),sz*(t===1?.014:t>.911?.003:.006),
    joint,t===1?gold:t>.911?honey:jade,{steps:55,n:6});
 const upper=b.joint(opt.key??'HatTip',at(-.024,.287,-.056),joint);
 const bind=(p,t)=>weights(joint,upper,smooth(.119,.542,(p.y-o.y)/sz));
 const crown=[[0,-.018,0,.393,.384,0],[0,.08,-.009,.362,.357,0],
   [0,.238,-.026,.269,.256,.06],[-.043,.374,-.056,.191,.181,.531],
   [-.152,.478,-.054,.134,.139,1.17],[-.282,.527,-.022,.093,.099,1.413],
   [-.42,.493,.036,.069,.066,2.319],[-.466,.411,.084,.036,.042,3.01],
   [-.45,.354,.098,.015,.021,3.491]];
 const cut=(u,a,d=0)=>{
   const [x,y,z,rx,rz,theta]=spline(crown,u);
   const fold=(.061*cos(7*a+u*5)+.042*sin(5*a-u*11))*smooth(.251,.593,u);
   const side=(rx*(1+fold)+d)*sin(a);
   return at(x+cos(theta)*side,y+sin(theta)*side,z+(rz*(1+fold)+d)*cos(a));
 };
 loft(g,43,39,u=>{
   const center=at(...spline(crown,u));
   return {center,rim:a=>{
     const point=cut(u,a);
     const color=dye(shell,light,.273+.246*cos(a*6+.361)*smooth(.16,.471,u)+u*.3);
     return {point,skin:bind(point),color,uv:[u,a],finish:[cloth,1]};
   }};
 });
 const collar=(t,a)=>cut(.127+t*.096+.007*sin(a),a,.006);
 band(g,collar,(u,a)=>dye(wine,rose,.47+.23*sin(6*a)),bind,{r:.008*sz});
 const pin=collar(.59,0);
 const normal=new V(0,.582,.812);
 cab(g,pin,normal,.086*sz,.091*sz,.046*sz,bind,tide,{rim:.014*sz});
 crescent(g,pin.clone().addScaledVector(normal,.041*sz),normal,sz*.051,bind,honey,{tilt:.51});
 sphere(g,pin.clone().addScaledVector(normal,.052*sz).addScaledVector(axisY,.013*sz),.016*sz,bind,ice,{slot:glow});
 const seal=b.joint((opt.key??'Hat')+'Star',at(-.45,.349,.098),upper);
 loopRing(g,at(-.45,.326,.098),axisZ,.033*sz,.008*sz,seal,gold);
 cab(g,at(-.448,.248,.106),axisZ,.042*sz,.056*sz,.044*sz,seal,jade,{rim:.009*sz,slot:glow});
 const tassels=[];
 for(const s of sides){
   const pos=rim(1,s*1.388);
   const link=b.joint((opt.key??'Hat')+'Charm'+s,pos,joint);
   const k=pos.clone().addScaledVector(axisY,-.079*sz);
   loopRing(g,pos.clone().addScaledVector(axisY,-.038*sz),axisZ,.046*sz,.009*sz,link,honey);
   if(opt.tassels!==false)fringe(g,k,link,.295*sz,wine,jade);
   tassels.push(link);
 }
 return (f,{w,swing})=>{
    f.spin(upper,-.131*swing,.077*sin(w-.15),.167*swing-.028);
    f.spin(seal,.449*swing,.24*sin(w-.7),-.139*cos(w)-.41*swing);
    tassels.forEach((j,i)=>f.spin(j,.62*swing+.161*sin(2*w-.446*i),.13*sin(w*2-.939*i),.093*cos(w-.373*i)));
 };
}

export function wizard(b,make){
 const {g}=b;
 const f=make({slot:cloth,paint:(x,y,z,p)=>{
   const band=smooth(.15,.169,y-.031*cos(13*x))*smooth(.241,.216,y-.031*cos(13*x));
   return dye(dye(ink,plum,.114+.171*cos(x*24-4*y)+.451*y),jade,.469*band);
 }});
 for(const s of sides){
   faceLens(f,.162*s,.39,.111,.068,{style:orb,arch:.147,depth:.032,tilt:s*.27,brow:coal});
   f.stroke(mirror([[.04,.462,.013,.004],[.124,.484,.011,.018],[.214,.546,.011,.028],[.304,.564,-.01,.002]],s),
    (u)=>dye(gold,honey,u),{slot:metal});
 }
 const point=(u,a)=>{
    const y=.069+.061*u+.01*cos(a*9);
    const [,x,d,z]=f.slice(y);
    return new V((x+.014)*sin(a),y,(d+.014)*cos(a)+z);
 };
 band(g,point,(u,a)=>dye(deep,jade,.454+.253*cos(a*9)),p=>f.bind(p.y),{r:.008});
 const beard=[[0,.31,.448,.017],[.043,.321,.432,.025],[.123,.267,.421,.026],
    [.219,.274,.392,.017],[.268,.335,.342,.012],[.26,.379,.323,.001]];
 for(const s of sides){
   const j=b.joint('Whisker'+s,[0,.31,.426],head);
   cord(g,mirror(beard,s),j,t=>dye(honey,bone,t),{slot:fur,n:9,steps:17,axis:axisY});
   b.secondary.push((a,{swing,w})=>a.spin(j,-.234*swing,.133*s*swing,.082*s*sin(w-.473*s)));
 }
 cab(g,f.at(0,.337,.022),[0,.126,1],.035,.056,.031,head,rose);
 const hat=b.joint('Hat',[0,.578,-.01],head);
 b.secondary.push((a,{swing,w})=>a.spin(hat,-.162*swing-.057,.064*sin(w-.264),.083*swing-.027));
 b.secondary.push(pointedCap(b,hat,[0,.559,-.027],1.054));
}

export function cyclops(b,make){
 const {g}=b;
 const spiky=b.id==='GreenSpikyBlob';
 const f=make({slot:lacquer,paint:(x,y,z,p)=>{
   const value=.488*y+.083*cos(y*12-3*z+.42*sin(9*x))+.069*sin(9*x+2*z);
   return dye(spiky?deep:tide,spiky?jade:mist,value+.231);
 }});
 const w=spiky?.157:.174;
 const eye=faceLens(f,0,.481,w,w*1.047,{inset:.023,depth:.096,style:spiky?bar:orb,liner:deep,tilt:spiky?-.093:.027,brow:false});
 const rim=a=>eye(1.093*cos(a),1.093*sin(a),.087);
 braid(g,rim,.012,head,honey,{axis:axisZ});
 for(let i=0;i<8;i++){
    const a=tau*i/8;
    const p=rim(a);
    cab(g,p,axisZ,.018,.017,.017,head,jade,{rim:false,n:8,slot:i%2===0?glow:glaze});
 }
 for(const s of sides){
    f.stroke(mirror([[0,.218,.011,.009],[.037,.192,.009,.01],[.081,.197,.009,.007],[.109,.23,.005,.002]],s),kohl,{slot:dark});
 }
 const count=spiky?12:8;
 for(let row=0;row<(spiky?4:3);row++){
    const y=(spiky?[.948,.817,.599,.33]:[.96,.846,.534])[row];
    const n=row===0?4:count;
    for(let i=0;i<n;i++){
       const a=tau*(i+.31*row)/n;
       if(cos(a)>(spiky?[1,.62,.59,.27]:[1,.541,.35])[row])continue;
       const h=y*f.h+.019*sin(a*3+row);
       const [,rx,rz,z]=f.slice(h);
       const v=new V(rx*sin(a),h,z+rz*cos(a));
       const dir=new V(sin(a),row===0?2.823:row===1?.974:row===2?.38:.176,cos(a)).normalize();
       const l=(spiky?.271:.123)*(.821+.16*sin(2.3*i-row*.79));
       const radius=(spiky?.053:.091)*(.809+.186*cos(i*2.281+row));
       const spike=(u,r)=>[...v.clone().addScaledVector(dir,u*l).add(new V(0,u*u*(spiky?.031:.012),-u*u*.038)).toArray(),r*radius];
       const rows=spiky?[spike(-.187,1.22),spike(.06,1),spike(.538,.54),spike(1,.024)]:
         [spike(-.359,1),spike(.315,1),spike(.804,.689),spike(.952,.031)];

       cord(g,rows,p=>f.bind(p.y),(t,a)=>spiky?dye(ink,jade,t*t):dye(tide,mist,t*.765),
         {slot:spiky?ivory:lacquer,n:9,steps:8});
       if(spiky&&row<3)loopRing(g,xyz(spike(.061,1)),dir,radius,.008,head,gold,{n:5,m:10});
    }
 }
 // White spots on a dark skin, leaving a window for the iris.
 for(let i=0;i<95;i++){
   const h=f.h*(.251+.601*((i*.618033)%1)),a=2.177*i;
   if(cos(a)>.753)continue;
   const [,rx,rz,z]=f.slice(h);
   const p=new V(rx*sin(a),h,z+rz*cos(a));
   sphere(g,p,.005+.009*((i*.271)%1),f.bind(p.y),i%5?mist:honey,{slot:glaze,n:6,steps:4});
 }
}
