import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {lens,faceLens,ruby} from './eyes.mjs';

// The mandibles share a seam. The bill curves down towards its tip, so
// the upper mandible can project beyond the lower in birds of prey.
export function bill(b,at,kind,size=1,j=head,key='Jaw'){
 const {g}=b;
 const q=xyz(at),large=kind==='horn',grey=kind==='rock',round=kind==='puff',sharp=kind==='hawk';
 const tone=grey?smoke:round?rose:gold,tip=grey?night:large?honey:sharp?coal:rgb(0xe26e25);
 const w=size*(large?.121:grey?.07:round?.114:.093);
 const l=size*(large?.417:grey?.232:round?.168:.227);
 const depth=size*(large?.146:round?.084:grey?.059:.092);
 const lower=b.joint(key,q,j);
 const atU=(u,x,y)=>q.clone().add(new V(x*w,
   y*depth-(large?.818:sharp?.682:grey?.368:round?.119:.417)*max(0,u)**2.72*depth,l*u));
 const tipU=sharp?.771:.949;
 const radius=t=>max(.009,(1-.981*t**1.53)**(round?.483:.657));
 const profile=u=>radius(u)*(.87+.184*sin(4*u));
 for(const top of [false,true]){
    const key=top?j:lower,k=top?1:-1;
    loft(g,17,21,t=>{
       const u=t*(top?1:tipU);
       const side=profile(t)*(top?1:.94);
       const d=top?.953:.571;
       const center=atU(u,0,.321*k*d*side);
       return {center,rim:a=>{
         const x=cos(a),y=sin(a),wing=side*x;
         const h=(y>=0?y*d:0)*side-.039*abs(wing)+.011;
         const point=atU(u,wing,k*h);
         const color=y<-.02?kohl: wash(dye(tone,tip,smooth(.319,.985,u)),top?.86+.231*y:.726-.097*y);
         return {point,color,skin:key,uv:[u,x],finish:[ivory,1]};
       }}
    });
 }
 const tongue=[[-.031,.24,.02],[.221,.393,.136],[.511,.234,.123],[.677,.002,.063]];
 const pad=tongue.map(([t,r,h])=>[...atU(t,0,-.033).toArray(),r*w,h*depth]);
 cord(g,pad,lower,t=>dye(wine,rose,t),{slot:lacquer,axis:axisX,n:10,steps:8});
 for(const s of sides){
   if(grey){
     bead(g,atU(.232,.44*s,.598),.034*size,.031*size,.061*size,j,bone,{slot:fur});
   }
   const p=atU(.286,.645*s,.656);
   cab(g,p,[s*.72,.684,.127],.015*size,.009*size,.012*size,j,kohl,{rim:.003*size,trim:grey?bone:copper,slot:dark,n:8});
 }
 if(large){
   const rows=[[0,.69,-.361,.831,.799],[0,1.203,-.052,.835,.711],[0,1.391,.19,.758,.599],
     [0,1.671,.435,.543,.514],[0,1.671,.571,.381,.347],[0,1.497,.661,.052,.099]];
   cord(g,rows.map(([x,y,z,r,h])=>[...atU(z,x,y).toArray(),r*w,h*depth]),j,(t,a)=>dye(dye(copper,honey,smooth(.137,.861,t)),coal,.941*smooth(.687,.852,t)),
     {slot:ivory,n:18,steps:19,axis:axisX});
 }
 return lower;
}

function plumes(b,mode){
 const {g}=b;
 const hen=mode==='Chicken',dove=mode==='Pigeon';
 const anchor=b.joint('Fan',[0,.292,-.206],body);
 const n=hen?9:7;
 for(let i=0;i<n;i++){
   const t=2*i/(n-1)-1,l=1-.466*t*t;
   const y=hen?.544:dove?.211:.298;
   const z=hen?.288:dove?.436:.351;
   const path=[[t*.086,.263,-.209,.023],[.154*t,.309+y*l*.197,-.334,.061],
    [t*.241,.297+y*l*.71,-.253-.684*z*l,.069],[t*.279,.284+y*l*.884,-.257-.93*z*l,.049],
    [t*.302,.279+y*l,-.281-z*l,.004]];
   quill(g,path,[0,hen?.254:.831,.756],anchor,(u,v)=>dye(dye(ink,dove?smoke:jade,.816*u),dove?mist:honey,.738*arc(u,.694,.75,.789,.914)),
     {steps:12,n:9,soft:.185});
 }
 for(const s of sides){
   const j=b.joint('Wing'+s,[.331*s,.447,.036],head);
   for(let i=0;i<6;i++){
     const v=i/5;
     const line=mirror([[.268,.436+.089*v,.141-.143*v,.042],[.412+.031*(1-v),.385+.146*v,.094-.148*v,.073],
       [.461-.035*v,.298+.166*v,-.019-.197*v,.069],[.423+.027*v,.227+.143*v,-.156-.271*v,.061],
       [.388+.073*v,.196+.166*v,-.213-.344*v,.004]],s);
     quill(g,line,[s,0,0],j,(t,u)=>dye(dye(dove?smoke:ink,dove?tide:slate,.72*t),dove?ink:jade,
       .819*arc(t,.532,.601,.633,.699)+.819*arc(t,.731,.797,.842,.899)),{soft:.353,steps:12});
   }
   for(let i=0;i<5;i++){
      const v=i/4;
      const path=mirror([[.286,.49,.174-.167*v,.043],[.429,.444+.123*v,.153-.241*v,.067],
        [.487,.387+.143*v,.072-.248*v,.076],[.505,.333+.128*v,.006-.285*v,.044],
        [.481,.293+.134*v,-.049-.317*v,.005]],s);
      quill(g,path,[s,0,.07],j,(u,v)=>dye(dove?slate:night,dove?tide:jade,
         .667*u+.271*arc(u,.592,.729,.765,.844)),{steps:10,n:8,soft:.444});
    }
   b.secondary.push((a,{swing,w,prep,bite})=>a.spin(j,.21*swing,s*(-.27*bite+.159*prep+.087*sin(w-.184)),s*.379*swing));
 }
 b.secondary.push((a,{swing,w})=>a.spin(anchor,-.488*swing,.197*sin(w-.541),.088*cos(w)));
}

export function roundBird(b,make){
 const {g}=b,hen=b.id==='Chicken',dove=b.id==='Pigeon';
 const crown=hen?night:dove?smoke:ink;
 const f=make({slot:fur,paint:(x,y,z)=>{
    const neck=arc(y,.104,.176,.423,.599);
    const throat=dove?dye(tide,plum,.407+.459*sin(12*y+2*x)):hen?tide:honey;
    const bib=hen?.432:dove?.872:smooth(.389,.742,z)*.95;
    return dye(dye(ink,crown,smooth(.18,.923,y)),throat,neck*bib);
 }});
 for(const s of sides){
    faceLens(f,s*(hen?.205:dove?.187:.236),dove?.532:.484,dove?.089:.093,hen?.072:.096,
      {inset:.013,depth:.037,style:orb,liner:dove?wine:night,brow:dove?gold:kohl,gilded:dove,tilt:s*.079});
    if(!dove)f.stroke(mirror([[.121,.551,.016,.004],[.206,.601,.011,.026],[.334,.567,-.003,.006]],s),hen?tide:honey,{slot:fur});
 }
 const pt=f.at(0,dove?.428:hen?.385:.389,-.058);
 const jaw=bill(b,pt,dove?'rock':hen?'hen':'horn',hen?1.143:1.067);
 b.secondary.push((a,{prep,bite,pain,idle,t})=>a.spin(jaw,.258*prep+.361*bite+.167*pain+(idle?.137*pulse(t,.76,.061):0)));
 plumes(b,b.id);
 if(hen){
    const comb=b.joint('Comb',[0,.766,.025],head);
    for(let i=0;i<4;i++){
      const t=i/3,h=.178+.136*sin(t*3.14);
      const rows=[[0,.667,.202-.398*t,.058,.062],[0,.774,.183-.369*t,.062,.096],
        [0,.745+h*.674,.189-.403*t,.047,.082],[-.017,.74+h*.937,.164-.421*t,.028,.044],
        [-.025,.74+h,.121-.449*t,.009,.01]];
      cord(g,rows,comb,t=>dye(wine,rose,t),{n:11,steps:10,slot:lacquer});
    }
    for(const s of sides){
      const lobe=b.joint('Wattle'+s,[.052*s,.364,.373],head);
      const rows=[[.046,.354,.377,.027,.022],[.053,.267,.436,.041,.038],[.072,.196,.438,.059,.049],
        [.065,.148,.433,.039,.031],[.061,.139,.428,.009,.01]];
      cord(g,mirror(rows,s),lobe,t=>dye(wine,rose,t),{slot:lacquer,n:12,steps:11});
      b.secondary.push((a,{swing,w})=>a.spin(lobe,-.21*swing+.071*sin(w-.73*s),0,s*.082*swing));
      for(let i=0;i<4;i++){
         const path=mirror([[.251,.429,.158,.053],[.345,.41-.035*i,.192,.052],[.411,.412-.073*i,.142,.047],[.496-.019*i,.471-.085*i,.087,.002]],s);
         quill(g,path,[.53*s,0,.947],head,t=>dye(ink,i===1?honey:jade,.841*t));
      }
    }
    b.secondary.push((a,{swing})=>a.spin(comb,.418*swing,0,.131*swing));
 }else if(dove){
    for(let j=0;j<2;j++)for(let i=0;i<23;i++){
       const a=tau*(i+.45*j)/23;
       const path=[[.445,.023,-.011],[.376,.068,.004],[.321,.061,.016],[.274,.004,.024]].map(([u,w,r])=>{
          const y=u-.092*j+.033*cos(3*a);
          const [,rx,rz,z]=f.slice(y);
          return [(rx+r)*sin(a),y,(rz+r)*cos(a)+z,w];
       });
       quill(g,path,[sin(a),0,cos(a)],(u,v,l,p)=>f.bind(p.y),(u,v)=>dye(j?plum:tide,j?jade:mist,.412*u+.182*cos(2.674*i-.411*u)),
         {n:6,steps:6,soft:.186});
    }
 }else{
    for(const s of sides){
       const j=b.joint('Crest'+s,[.212*s,.664,-.043],head);
       quill(g,mirror([[.179,.547,-.044,.052],[.247,.753,-.093,.114],[.303,.901,-.144,.077],[.339,.977,-.204,.003]],s),
          [0,.278,.981],j,(u,x)=>dye(ink,gold,smooth(.553,.87,u)),{soft:.492,n:12,steps:14});
       b.secondary.push((a,{swing,w})=>a.spin(j,.149*swing,.077*sin(w),s*.194*swing));
    }
 }
}
