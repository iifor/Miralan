import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,pearl,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {gape,fangs} from './features.mjs';
import {faceLens,lens,ruby} from './eyes.mjs';
import {braid,band,fringe,crescent} from './insignia.mjs';

export function horn(g,rows,j,opt={}){
 const basal=opt.start??coal,tip=opt.end??bone;
 cord(g,rows,j,(u,a)=>{
    const rings=.295*smooth(.26,1,cos(u*57+.12*cos(a*3)))*smooth(.654,.358,u);
    return wash(dye(basal,tip,smooth(.031,.957,u)),1-rings);
 },{slot:opt.slot??ivory,n:opt.n??12,steps:opt.steps??26,axis:opt.axis??axisZ});
 for(const u of opt.bands??[.222,.296]){
   const entry=spline(rows,u);
   const p=xyz(entry),d=xyz(spline(rows,u+.011)).sub(xyz(spline(rows,u-.011)));
   loopRing(g,p,d,entry[3],entry[3]*.126,j,opt.band??gold,{m:15,n:6});
 }
}
export function locks(g,guide,n,bind,tone,opt={}){
 const axis=xyz(n);
 cord(g,guide,bind,tone,{axis,n:9,steps:11,slot:fur,...opt});
}
export function dogMask(b,make){
 const {g}=b;
 const biscuit=rgb(0xda8541);
 const f=make({slot:fur,paint:(x,y,z,p)=>{
   const brow=arc(y,.293,.507,.769,.927);
   const blaze=smooth(.213,.096,abs(x+.047*sin(y*14)));
   const face=dye(night,coal,.487+.251*cos(x*14+y*4));
   const bib=smooth(.451,.247,y-.043*cos(10*x))*smooth(.17,.793,z);
   return dye(dye(face,biscuit,brow*(.411-.336*cos(x*7))),bone,max(blaze*smooth(.308,.629,z),bib));
 }});
 const nose=f.at(0,.389,.139);
 const chin=b.joint('Jaw',[0,.274,.344],head);
 bead(g,[0,.286,.437],.167,.114,.089,chin,kohl,{slot:dark,n:16,steps:9});
 const tongue=[[0,.297,.476,.046,.027],[0,.223,.524,.074,.023],[0,.155,.506,.053,.029],[0,.141,.487,.01,.016]];
 cord(g,tongue,chin,t=>dye(wine,rose,t),{slot:pearl,n:12,steps:12});
 cord(g,[[0,.266,.537,.006],[0,.211,.547,.007],[0,.17,.536,.001]],chin,wine,{slot:dark,n:5,steps:6});
 for(const s of sides){
    faceLens(f,.192*s,.493,.104,.097,{style:orb,depth:.046,tilt:-s*.158,liner:coal});
    f.stroke(mirror([[.054,.539,.017,.003],[.135,.631,.012,.038],[.228,.632,.004,.027],[.276,.609,.002,.004]],s),
     biscuit,{slot:fur,axis:axisY,n:10});
    const pad=[.096*s,.337,.437];
    bead(g,pad,.124,.104,.111,head,bone,{slot:fur,n:15,steps:11});
    for(let i=0;i<3;i++){
      const a=tau*i/3;
      const x=cos(a)*.038,y=sin(a)*.026;
      sphere(g,[pad[0]+s*(.031+x),.329+y,pad[2]+.112*Math.sqrt(max(.001,1-((x+.031)/.124)**2-((y-.008)/.104)**2))],
        .01,head,plum,{slot:dark,n:7,steps:4});
    }
    const ear=b.joint('Ear'+s,[.241*s,.713,.008],head);
    const guide=[[.193,.681,-.022,.083,.064],[.308,.771,.003,.154,.086],[.398,.733,.076,.138,.082],
      [.434,.583,.142,.113,.061],[.421,.466,.176,.061,.043],[.386,.424,.172,.013,.011]];
    locks(g,mirror(guide,s),axisZ,ear,(u,a)=>dye(ink,biscuit,.484*u+.106*cos(a)),{steps:19,n:15});
    b.secondary.push((a,{w,swing})=>a.spin(ear,-.38*swing,.111*sin(w-.173*s),s*.471*swing));
 }
 cab(g,nose,[0,.311,.987],.099,.067,.057,head,ink,{slot:glaze,rim:false});
 for(const s of sides)cab(g,nose.clone().add(new V(.047*s,-.008,.044)),[s*.326,.162,.913],.018,.021,.007,head,black,{rim:false,slot:dark});
 const tail=b.joint('Tail',[0,.249,-.317],body);
 const path=[[0,.243,-.274,.056],[0,.331,-.483,.078],[.03,.463,-.531,.087],[.099,.626,-.53,.059],
   [.104,.724,-.491,.009]];
 cord(g,path,tail,t=>dye(coal,bone,smooth(.631,.784,t)),{n:12,steps:16,slot:fur});
 b.secondary.push((a,{w,swing,bite,idle})=>{
   a.spin(chin,.13*cos(w*2)+.227*bite);
   const wag=idle?w*3:w;
   a.spin(tail,-.188*swing,.167*sin(wag),.473*sin(wag-.331));
 });
}


export function snowMask(b,make){
 const {g}=b;
 const snow=rgb(0xc1cfe5),blue=rgb(0x3c5a82);
 const f=make({slot:fur,paint:(x,y,z)=>{
    const fur=dye(blue,snow,.536+.244*cos(16*x+4*y+.459*sin(14*y))+y*.325);
    const face=smooth(.867,.592,abs(x))*arc(y,.1,.211,.813,.884)*smooth(.34,.611,z);
    return dye(fur,dye(ink,tide,.711*y),face);
 }});
 gape(f,x=>.265+.044*x*x,.194,.063,.084,
   {upper:fangs([[.211,.079,.021,.009],[.369,.046,.019,.004]]),lower:fangs([[.092,.123,.018,-.009],[.302,.056,.012,.004]]),lip:tide});
 const snout=f.at(0,.409,.025);
 cab(g,snout,axisZ,.097,.061,.047,head,deep,{slot:lacquer,rim:false});
 for(const s of sides){
    faceLens(f,.161*s,.476,.104,.078,{style:orb,depth:.039,tilt:s*.19,liner:plum});
    cab(g,snout.clone().add(new V(.049*s,-.011,.039)),[s*.381,-.17,1],.018,.012,.005,head,ink,{rim:false,slot:dark});
    f.stroke(mirror([[.035,.54,.024,.019],[.128,.573,.031,.049],[.211,.623,.036,.042],[.292,.661,-.007,.003]],s),
       snow,{slot:fur,n:11,axis:axisY});
    const rows=[[.221,.632,.007,.116],[.374,.676,-.022,.098],[.517,.708,-.014,.076],
      [.626,.793,.053,.051],[.661,.886,.093,.028],[.641,.971,.103,.003]];
    horn(g,mirror(rows,s),head,{start:night,end:rgb(0x56344d),bands:[.326,.394]});
    for(let i=0;i<3;i++){
       const path=mirror([[.237,.615-.093*i,.083,.064,.066],[.333,.523-.089*i,.18,.109,.073],
           [.376,.404-.096*i,.2,.081,.066],[.424,.303-.063*i,.161,.041,.033],[.479,.291-.091*i,.111,.001,.003]],s);
       locks(g,path,axisX,head,u=>dye(blue,snow,.339+.663*u));
    }
 }
 for(let i=0;i<23;i++){
    const a=.897+i*(tau-1.794)/22,y=.653+.121*sin(3.773*i);
    const point=(h,r,w)=>[sin(a)*r,h,cos(a)*r-.015,w,w*.512];
    const l=.391+.067*cos(i*3.176);
    const path=[point(y+.058,.214,.082),point(y,.339,.084),point(y-l*.437,.441,.092),
      point(y-l*.88,.474,.046),point(y-l,.514,.003)];
    path[3][0]+=.032*sin(3*i);
    path[4][0]+=.056*sin(3*i);
    locks(g,path,[cos(a),0,-sin(a)],q=>f.bind(q.y),t=>dye(blue,snow,.22+.601*t+.129*sin(3.741*i)));
 }
 const fringe=b.joint('Fringe',[0,.804,.011],head);
 for(let i=-3;i<=3;i++){
    const x=i*.077,k=.977-.082*abs(i),l=.041*cos(i*3);
    const path=[[x,.665,-.121,.034,.054],[x,.849*k,.017,.11,.072],
      [x-.027,.899*k,.133,.11,.069],[x-.04,.776*k+l,.311,.078,.051],[x-.012,.637*k+l,.36-.017*abs(i),.004,.012]];
    locks(g,path,axisX,fringe,t=>dye(blue,ice,.405+.246*t));
 }
 b.secondary.push((a,{w,swing})=>a.spin(fringe,-.167*swing,0,.057*sin(w)));
}

export function tuskMask(b,make){
 const {g}=b;
 const f=make({paint:(x,y,z)=>{
   const mask=smooth(.447,.734,z)*arc(y,.289,.373,.805,.897);
   return dye(dye(ink,slate,.346+.165*sin(12*x+.17*y)),tide,mask*.678);
 }});
 for(const s of sides){
    const ear=b.joint('Ear'+s,[.318*s,.571,-.027],head);
    const rows=[[.253,.524,-.038,.114,.083],[.407,.55,-.057,.118,.081],[.562,.647,-.112,.089,.054],
      [.682,.796,-.124,.003,.007]];
    cord(g,mirror(rows,s),ear,u=>dye(deep,jade,u*.857),{n:12,steps:12,axis:axisY,slot:lacquer});
    const inner=[[.379,.52,.012,.034,.027],[.474,.594,.002,.074,.027],[.609,.708,-.074,.008,.006]];
    cord(g,mirror(inner,s),ear,u=>dye(wine,rose,.771*u),{axis:axisY,n:9,steps:8,slot:fur});
    if(s===1){
      loopRing(g,[.499,.456,-.044],axisZ,.096,.021,ear,gold,{m:24,n:8});
      sphere(g,[.509,.361,-.036],.032,ear,jade,{slot:glaze});
    }
    b.secondary.push((a,{swing,w})=>a.spin(ear,.283*swing,-.14*s*cos(w),s*.369*swing));
    faceLens(f,s*.198,.496,.118,.077,{style:slit,tilt:.263*s,inset:.019,depth:.052,brow:ink});
    f.stroke(mirror([[.048,.519,.036,.01],[.147,.581,.019,.049],[.253,.663,.024,.041],[.344,.676,-.006,.003]],s),
      (t)=>dye(ink,jade,t),{slot:scale,n:10,axis:axisY});
 }
 const jaw=b.joint('Jaw',[0,.267,.329],head);
 bead(g,[0,.228,.354],.241,.156,.159,jaw,slate,{slot:lacquer,n:22,steps:14});
 const curve=[[-.203,.313,.415,.011],[-.094,.29,.505,.021],[.084,.288,.511,.022],[.21,.312,.407,.007]];
 cord(g,curve,jaw,kohl,{slot:dark,steps:18,axis:axisY});
 cab(g,f.at(0,.412,.039),[0,.131,1],.093,.052,.047,head,deep,{rim:false,slot:scale});
 for(const s of sides){
    horn(g,mirror([[.157,.215,.443,.047],[.194,.279,.474,.046],[.216,.354,.481,.026],[.212,.422,.477,.002]],s),
       jaw,{bands:[.249],start:copper,end:bone,n:10,steps:14});
    cab(g,[.042*s,.411,.48],[s*.185,0,1],.013,.011,.01,head,kohl,{slot:dark,rim:false});
    const stripe=mirror([[.095,.203,.499,.005],[.046,.174,.504,.014],[0,.139,.476,.01]],s);
    cord(g,stripe,jaw,gold,{n:6,steps:9});
 }
 b.secondary.push((a,{bite,prep,pain})=>a.spin(jaw,.236*prep+.101*pain-.081*bite));
 // The shaved back of the head carries an inset curved band.
 const collar=(t,a)=>{
    const y=.121+.054*t+.047*cos(3*a)+.11*smooth(.15,1,cos(a));
    const [,x,d,z]=f.slice(y);
    return new V((x+.009)*sin(a),y,z+(d+.01)*cos(a));
 };
 band(g,collar,(u,a)=>dye(wine,rose,.379+.25*cos(a*21)),p=>f.bind(p.y),{r:.006});
 const crest=b.joint('Crest',[0,.722,.023],head);
 const rudder=b.joint('Braid',[0,.701,-.214],crest);
 for(let i=0;i<8;i++){
    const t=i/7,k=.941+.095*sin(4*t);
    const path=[[0,.667,.201-.418*t,.081,.033],[-.087+.094*t,.754,.246-.526*t,.081,.054],
      [-.083+.121*t,.948*k,.292-.781*t,.106,.043],[.024,.993*k,.234-.833*t,.051,.032],[.039,1.103*k,.099-.823*t,.003,.009]];
    const bind=p=>weights(crest,rudder,smooth(-.233,-.571,p.z));
    locks(g,path,axisX,bind,(u,a)=>dye(tide,ice,.591*u+.176*cos(a)));
 }
 b.secondary.push((a,{swing,w})=>{
    a.spin(crest,.112*swing,.163*sin(w),-.119*swing);
    a.spin(rudder,.311*swing,.27*sin(w-.723),-.216*swing);
 });
}

export function curl(g,guide,j,weight,opts={}){
 const start=opts.base??deep,end=opts.tip??jade;
 cord(g,guide,weight,(t,a)=>dye(dye(start,end,.144+.831*t),mist,.297*max(0,cos(7*a))*(.489+t*.493)),
   {axis:axisZ,n:11,steps:guide.length*3,slot:pearl});
 for(const u of opts.rings??[.19]){
   const row=spline(guide,u);
   loopRing(g,xyz(row),xyz(spline(guide,u+.011)).sub(xyz(spline(guide,u-.011))),row[3],.145*row[3],j,gold,{m:16,n:5});
 }
}
export function guestMask(b,make){
 const {g}=b;
 const f=make({slot:pearl,paint:(x,y,z)=>dye(dye(night,jade,.311+.484*y),deep,
   .579*smooth(.51,1,cos(4*x+15*y-.631*cos(11*z))))});
 for(const s of sides){
    const curls=[[.122,.582,-.021,.091],[.188,.728,-.047,.094],[.295,.932,-.033,.073],
      [.261,1.036,.019,.066],[.144,1.083,.041,.049],[.073,1.026,.067,.041],[.082,.942,.077,.033],
      [.158,.931,.093,.024],[.17,.965,.106,.011],[.139,.981,.119,.002]];
    const j=b.joint('Crown'+s,[s*.17,.668,-.018],head);
    const tip=b.joint('CrownTip'+s,[s*.286,.911,-.046],j);
    curl(g,mirror(curls,s),j,(p,t)=>weights(j,tip,smooth(.103,.34,t)),{rings:[.131,.169]});
    const coil=[[.286,.349,.06,.074],[.431,.408,.061,.079],[.598,.357,.127,.064],
      [.638,.243,.175,.054],[.574,.172,.214,.042],[.493,.186,.241,.034],[.479,.251,.252,.023],
      [.534,.262,.257,.011],[.541,.226,.259,.002]];
    const arm=b.joint('Tendril'+s,[.347*s,.37,.07],head);
    const finger=b.joint('Tip'+s,[.566*s,.374,.109],arm);
    curl(g,mirror(coil,s),arm,(p,t)=>weights(arm,finger,smooth(.184,.371,t)),{tip:mist});
    b.secondary.push((a,{swing,w,bite})=>{
       a.spin(j,.216*swing,s*.238*swing,s*.126*swing);
       a.spin(tip,.237*sin(w-.318*s)+.354*swing,s*.096*cos(w),s*.157*swing);
       a.spin(arm,-.146*swing,-s*(.141*sin(2*w)+.461*bite),s*(.213*swing+.112*sin(w+.431*s)));
       a.spin(finger,-.213*swing,-s*.27*bite,s*.218*sin(w-.478));
    });
    for(let i=0;i<3;i++){
       const x=(.207+.031*i)*s,y=.516-.063*i;
       const p=f.at(x,y,.004);
       cab(g,p,f.normal(x,y),.017,.018,.01,head,ice,{slot:glow,rim:.004,n:7});
    }
 }
 const eye=faceLens(f,0,.426,.16,.142,{style:glass,depth:.064,inset:.032,brow:gold,gilded:true});
 braid(g,a=>eye(1.114*sin(a),1.11*cos(a),.037),.011,head,gold,{axis:axisZ});
 crescent(g,f.at(0,.227,.016),[0,-.1,1],.104,head,honey);
 ruby(g,f.at(0,.641,.007),.034);
}


export function hilt(g,guard,dir,length,j,tone=wine){
 const n=xyz(dir).normalize(),p=xyz(guard);
 const at=u=>p.clone().addScaledVector(n,length*u);
 const r=.143*length;
 const row=(t,w)=>[...at(t).toArray(),r*w];
 cord(g,[row(-1.08,1.11),row(-.061,1.268),row(.063,1),row(.934,.977),row(1,.944)],j,
   t=>t<.571?ink:tone,{n:11,steps:12,slot:cloth});
 bead(g,p,.347*length,.051*length,.252*length,j,gold,{slot:metal,up:n,right:n.clone().cross(axisZ).normalize(),n:14});
 for(const u of [.096,.93,1])loopRing(g,at(u),n,r,.267*r,j,honey,{n:5,m:12});
 const right=n.clone().cross(axisZ).normalize(),up=n.clone().cross(right);
 for(const s of sides){
    const rows=Array.from({length:41},(_,i)=>{
      const t=i/40,a=s*4.5*tau*t;
      const point=at(.119+.798*t).addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a));
      return [...point.toArray(),.174*r];
    });
    cord(g,rows,j,s<0?ink:night,{steps:40,n:5,axis:n,slot:cloth});
 }
 sphere(g,at(1.076),.776*r,j,jade,{slot:glaze});
}

export function ninjaMask(b,make){
 const {g}=b;
 const f=make({slot:cloth,paint:(x,y,z)=>dye(ink,slate,.13+.113*cos(16*y-2*z+.41*x)+.167*y)});
 const bandAt=(u,a)=>{
    const y=.59+.114*u+.019*sin(2*a+.487)-.027*cos(a);
    const [,x,d,z]=f.slice(y);
    return new V((x+.019)*sin(a),y,z+(d+.019)*cos(a));
 };
 band(g,bandAt,(u,a)=>dye(wine,rose,.418+.164*sin(a*7+3*u)),head,{r:.006});
 const p=bandAt(.5,0);
 cab(g,p,[0,.356,1],.098,.077,.031,head,night,{rim:.009,slot:metal});
 const n=new V(0,.387,.947);
 crescent(g,p.clone().addScaledVector(n,.038),n,.047,head,gold,{tilt:.372});
 sphere(g,p.clone().addScaledVector(n,.046).addScaledVector(axisY,.022),.013,head,ice,{slot:glow});
 const lip=(t,s)=>{
   const x=.357*(2*s-1)*(.841+.159*t);
   const y=.078+.262*t+.041*t*cos(x*10.3)+.043*abs(x);
   const ridge=.049*smooth(.19,0,abs(x));
   return f.at(x,y,.017+.038*(1-t*t)*cos(4.44*x)+ridge);
 };
 silk(g,lip,(u,v)=>dye(night,tide,.249+.281*cos(19*u+v*8.6)+.571*smooth(.721,.87,u)),(u,v,p)=>f.bind(p.y),{u:15,v:28,rim:0,slot:cloth});
 const hem=Array.from({length:25},(_,i)=>[...lip(1,i/24).toArray(),.007]);
 cord(g,hem,p=>f.bind(p.y),t=>dye(gold,night,smooth(.086,.299,min(t,1-t))),{slot:metal,axis:axisZ,steps:24,n:6});
 for(const s of sides){
    faceLens(f,s*.17,.465,.111,.058,{style:slit,tilt:s*.192,inset:.016,depth:.032,liner:kohl,brow:kohl});
    for(let i=0;i<3;i++){
      const x=.08+.061*i;
      const path=Array.from({length:6},(_,k)=>{
        const t=.266+.511*k/5;
        const v=.5+s*(x+.041*t);
        const point=lip(t,v);
        point.z+=.002;
        return [...point.toArray(),.007+.006*sin(k*.628)];
      });
      cord(g,path,p=>f.bind(p.y),i===0?copper:ink,{slot:i===0?metal:dark,n:6,steps:9});
    }
    hilt(g,[s*.318,.637,-.281],[s*.474,.906,-.161],.342,head,s===1?wine:tide);
 }
 const knot=bandAt(.54,Math.PI);
 sphere(g,knot,.091,head,wine,{slot:cloth});
 for(const s of sides){
    const j=b.joint('Knot'+s,knot,head);
    const q=b.joint('Stream'+s,[.256*s,.513,-.549],j);
    const guide=[[0,.66,-.292,.036],[.097,.557,-.456,.093],[.268,.534,-.578,.084],
       [.417,.611,-.648,.067],[.593,.617,-.69,.051],[.669,.58,-.726,.009]];
    cord(g,mirror(guide,s).map(([x,y,z,w])=>[x,y+(s===1?x*.171:x*.229),z,w,.013]),
      (p,u)=>weights(j,q,smooth(.275,.677,u)),(t,a)=>dye(wine,rose,.169+.173*cos(a)+.463*t),{n:8,steps:18,axis:axisY,slot:cloth});
    b.secondary.push((a,{w,swing})=>{
       a.spin(j,.284*swing,.129*sin(w+.65*s),.196*cos(w-.243));
       a.spin(q,.413*swing,.221*sin(w-.513*s),.214*cos(w-.894));
    });
 }
}
