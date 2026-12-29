import {V,axisX,axisY,axisZ,xyz,loft,sweep,bead,spline,weights,mix,sat,smooth,dye,wash,rgb,sides,cos,sin,abs,hypot,min,max,tau,body,head,ink,black,night,slate,kohl,coal,plum,smoke,wine,rose,copper,gold,honey,bone,deep,tide,jade,mist,ice,irisGold,lacquer,fur,vane,metal,ivory,dark,glow,orb,slit,bar,glass,accent,cloth,scale,glaze,mirror,cord,loopRing,sphere,quill,cab,animal,act,rotate,arc,pulse,loop,Q,silk,stations,petal,random} from './forge.mjs';

import {faceLens,lens,ruby} from './eyes.mjs';

export function cat(b,make){
 const {g}=b;
 const f=make({slot:fur,paint:(x,y,z,p)=>{
   const chin=smooth(.42,.274,y-.026*cos(x*13))*smooth(.41,.91,z);
   const point=smooth(.139,.025,abs(x))*arc(y,.572,.767,.864,.917)*smooth(.582,.927,z);
   const pelt=dye(ink,slate,.269+.227*y+.176*sin(8*x+.85*cos(y*12)));
   const tiger=smooth(-.139,.887,cos(23*y+3*z+.744*cos(8*x)))*smooth(.41,-.123,z)*arc(y,.05,.213,.833,.95);
   const bib=dye(pelt,tide,.447*tiger);
   return dye(dye(bib,smoke,point),tide,chin*.834);
 }});
 for(const s of sides){
   faceLens(f,.184*s,.477,.128,.096,{tilt:s*.195,depth:.051,arch:.14,style:slit,liner:deep,brow:black});
   const brow=[[.06,.574,.019,.009],[.173,.617,.016,.022],[.252,.642,.008,.014],[.292,.661,-.005,.002]];
   f.stroke(mirror(brow,s),honey,{bind:head});
   const ear=b.joint('Ear'+s,[s*.224,.657,-.048],head);
   const rows=[[.211,.61,-.022,.145,.106],[.266,.715,-.019,.151,.114],[.338,.823,-.027,.108,.091],
     [.39,.942,-.039,.065,.053],[.421,1.009,-.032,.031,.03],[.434,1.058,-.017,.004,.006]];
   cord(g,mirror(rows,s),ear,(u,a)=>dye(ink,tide,.464*u+.192*cos(a)),{n:15,steps:14,axis:axisX,slot:fur});
   const insert=[[.251,.69,.072,.046,.022],[.306,.773,.067,.086,.032],[.362,.866,.037,.055,.024],
    [.406,.964,.004,.005,.009]];
   cord(g,mirror(insert,s),ear,t=>dye(plum,rose,t),{n:11,steps:12,axis:axisX,slot:fur});
   for(let i=0;i<3;i++){
     const stroke=[[.255,.363-.024*i,.004,.009],[.31,.379-.036*i,.016,.008],[.437,.399-.069*i,.043,.004],
       [.597-.023*i,.423-.108*i,.049,.001]];
     const path=stroke.map(([x,y,z,r],j)=>[x*s,y,[f.at(x*s,y,-.008).z,.323,.295,.234][j]+z,r]);
     cord(g,path,head,i===0?gold:bone,{slot:ivory,n:6,steps:10});
   }
   for(let j=0;j<2;j++){
     const path=[[.344,.472-.077*j,.106,.056,.061],[.396,.451-.088*j,.112,.048,.05],
       [.465,.471-.107*j,.1,.031,.029],[.532-.031*j,.522-.164*j,.057,.002,.004]];
     cord(g,mirror(path,s),head,(t,a)=>dye(dye(ink,tide,.534*t),mist,.583*t**3),{slot:fur,n:9,axis:axisY,steps:11});
   }
   if(s===1){
     loopRing(g,[.411,.809,-.005],axisZ,.062,.011,ear,honey);
     sphere(g,[.448,.762,.012],.026,ear,jade,{slot:glaze});
   }
   b.secondary.push((a,{swing,w})=>a.spin(ear,swing*.39,s*.057*sin(w-.54*s),s*(swing*.324+.076*cos(w+.781*s))));
 }
 const muzzle=f.at(0,.363,.012);
 cab(g,muzzle,[0,.043,1],.047,.032,.023,head,coal,{slot:glaze,rim:false});
 for(const s of sides){
   const curve=[[0,.344,.01,.009],[.021,.312,.011,.009],[.062,.311,.012,.008],[.092,.335,.006,.004]];
   f.stroke(mirror(curve,s),black,{slot:dark});
   const fang=[[.084,.32,.403,.017],[.083,.29,.414,.013],[.072,.264,.429,.001]];
   cord(g,mirror(fang,s),head,bone,{slot:ivory,axis:axisX});
 }
 ruby(g,f.at(0,.711,.006),.045);
 const rows=[[0,.274,-.31,.086],[.19,.26,-.477,.088],[.395,.294,-.441,.088],[.501,.431,-.32,.085],
  [.581,.611,-.246,.086],[.614,.76,-.214,.075],[.688,.827,-.205,.066],[.779,.813,-.19,.056],
  [.821,.742,-.169,.045],[.789,.673,-.166,.03],[.721,.657,-.154,.016],[.693,.684,-.142,.002]];
 const tail=b.joint('Tail',rows[1],body),tip=b.joint('TailTip',rows[4],tail);
 cord(g,rows,(_,u)=>weights(tail,tip,smooth(.261,.545,u)),(u,a)=>{
    const band=smooth(.574,.974,cos(u*43.762-.13*cos(a)))*smooth(.239,.361,u);
    return dye(dye(ink,jade,u*u),gold,max(band,.795*smooth(.731,.951,u)));
 },{steps:53,n:14,slot:fur,axis:axisY});
 b.secondary.push((a,{swing,w})=>{
    a.spin(tail,.148*cos(w),-.136*sin(w),.121*swing);
    a.spin(tip,.188*sin(w-.231),.13*cos(w-.438),.141*sin(w-.635));
 });
}

import {gape,fangs,webbed} from './features.mjs';

export function fish(b,make){
 const {g}=b;
 const f=make({slot:scale,paint:(x,y,z)=>{
   const belly=.478*smooth(.471,.065,y)*smooth(-.741,.832,z);
   const sea=dye(ink,tide,.069+.417*y+.167*cos(6*x+3*y));
   return dye(dye(sea,jade,.319*smooth(.427,.919,y)),ice,belly);
 }});
 const upper=fangs([[.071,.066,.012,.009],[.188,.126,.021,.006],[.301,.086,.015,.006],[.391,.065,.012,.006],[.467,.05,.009,.002]]);
 const lower=fangs([[.122,.128,.02,-.008],[.246,.089,.017,-.003],[.347,.076,.015,-.003],[.432,.068,.013,-.006]]);
 gape(f,x=>.295+.048*x*x,.343,x=>.109-.068*x*x,.101,{upper,lower,rim:.022,lip:tide,curl:.568});
 for(const s of sides){
   faceLens(f,.208*s,.525,.096,.084,{inset:.022,style:slit,depth:.044,tilt:s*.183,liner:tide,gilded:true,brow:gold});
   f.stroke(mirror([[.063,.52,.011,.006],[.142,.621,.013,.026],[.267,.632,.017,.036],[.351,.549,-.017,.006]],s),
     u=>dye(tide,jade,u),{slot:scale,bind:head,steps:12});
   for(let i=0;i<5;i++){
     const x=s*(.178+i*.044),y=.692-.011*i-.01*i*i;
     const p=f.at(x,y,.003);
     sphere(g,p,.008+.007*sin(.79*i),head,i%2?gold:mist,{slot:i%2?metal:glow,n:7,steps:5});
   }
   const fin=b.joint('Fin'+s,[s*.344,.375,-.008],head);
   webbed(g,(t,v,r)=>{
     const l=t*(1-.227*sin(v*3.14)+.049*r*t);
     return new V(s*(.353+.369*l),.352+v*.14+(.539*v-.199)*l+.075*l*l,
        -.042+.013*t*r-.238*l*l+.182*t*v);
   },fin,{rays:5,r:.01,light:rose,base:wine});
   b.secondary.push((a,{swing,w})=>a.spin(fin,-.3*swing,s*(.298*swing+.471*sin(2*w)),s*.594*swing));
 }
 const tail=b.joint('Tail',[0,.374,-.321],head);
 const fork=b.joint('Caudal',[0,.475,-.681],tail);
 cord(g,[[0,.372,-.295,.223,.239],[0,.368,-.467,.122,.157],[0,.438,-.633,.065,.081],[0,.511,-.729,.041,.047]],tail,
      u=>dye(tide,deep,u),{slot:scale,n:14,steps:14,axis:axisX});
 webbed(g,(t,s,r)=>{
    const l=t*(1-.296*sin(s*3.14)+.044*r*t);
    return new V(.027*t*r+.053*sin(3.14159*t),.449+.094*s+(s-.337)*.561*l,-.655-.054*s-.301*l);
 },(t,s,p)=>weights(tail,fork,smooth(-.643,-.793,p.z)),{rays:8,light:rose,base:deep,axis:axisX,r:.012});
 webbed(g,(t,s,r)=>new V(.015*r*t,.733-.36*s**1.46+t*(.178+.241*sin(3.14*(.161+.81*s))),-.016-s*.58-.067*t),
   (t,s,p)=>weights(head,tail,smooth(-.347,-.56,p.z)),{rays:8,light:rose,base:tide,axis:axisX,r:.009});
 const stem=b.joint('Lure',[0,.793,.066],head);
 const lamp=b.joint('Lantern',[0,1.012,.333],stem);
 const line=[[0,.737,.05,.036],[0,.913,.082,.022],[0,1.049,.214,.015],[0,1.064,.392,.013],[0,.991,.523,.015],[0,.894,.589,.023]];
 cord(g,line,(_,u)=>weights(stem,lamp,smooth(.41,.797,u)),u=>dye(tide,honey,u*u),{slot:metal,n:10,steps:24});
 bead(g,[0,.891,.591],.051,.027,.046,lamp,gold,{slot:metal,steps:6,n:12});
 bead(g,[0,.829,.602],.071,.084,.071,lamp,ice,{slot:glow,n:17,steps:12});
 loopRing(g,[0,.838,.605],[0,.991,-.162],.071,.005,lamp,honey);
 for(let i=0;i<5;i++){
   const t=tau*i/5;
   cord(g,[[.024*sin(t),.89,.591+.024*cos(t),.01],[.061*sin(t),.863,.601+.06*cos(t),.008],
      [.071*sin(t),.829,.604+.072*cos(t),.004]],lamp,honey,{axis:axisY,n:5});
 }
 b.secondary.push((f,{swing,w,idle})=>{
    f.spin(stem,.223*swing,.074*sin(w),-.124*cos(w));
    f.spin(lamp,.269*swing+.117*sin(w*2),.167*cos(w+.74),.042*cos(w));
    const phase=idle?2*w:w;
    f.spin(tail,.12*swing,.261*sin(phase-.811),0);
    f.spin(fork,-.168*swing,.314*sin(phase-1.849),.101*cos(w-.633));
 });
}

export {wizard,cyclops} from './lore.mjs';
