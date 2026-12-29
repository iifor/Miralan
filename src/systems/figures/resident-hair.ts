import { type Face, headSection } from './resident-portrait';
import { type Point, gold, mix, porcelain, silk, Sculpt, TAU } from './sculpt';

const strand=9, brass=0xe9b45e;

// Locks are elliptical rather than circular. Taper both ends of a swept
// brushstroke and keep the curved highlight in the same coordinates.
function lock(b:Sculpt, points:[Point,Point,Point,Point],width:number,c:number,flat=.5,steps=10){
  const [a,d,e,f]=points;
  const path:Point[]=[], radii:number[]=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,q=1-t;
    const component=(j:0|1|2)=>q*q*q*a[j]+3*q*q*t*d[j]+3*q*t*t*e[j]+t*t*t*f[j];
    path.push([component(0),component(1),component(2)]);
    radii.push(width*(.012+.98*Math.sin(Math.PI*Math.pow(t,.68))**.81));
  }
  b.sweep(path,radii,c,strand,flat,9);
}

function flower(b:Sculpt,x:number,y:number,z:number,r:number,c:number){
  for(let j=0;j<5;j++){
    const t=j*TAU/5+.15;
    b.oval([x+r*.62*Math.sin(t),y+r*.62*Math.cos(t),z],[r*.389,r*.591,r*.306],
      j%2?c:mix(c,0xffedc4,.33),porcelain,8,-t);
  }
  b.oval([x,y,z+r*.22],[r*.36,r*.36,r*.32],brass,gold,9);
}

export const keepsHair=(key:string)=>/Viking|Cowboy|Pirate|Classy|Worker|ChefHat|Witch|Wizard|Elf|CasualBald/.test(key);

export function villageHair(b:Sculpt,f:Face,key:string) {
  const {hair:base,accent,female,old}=f;
  const dark=mix(base,0x1b1425,.41), sun=mix(base,0xfbb77e,old?.19:.12);
  const bob=/Casual3|ChefFemale|Ninja|Zombie/.test(key);
  const soldier=/Soldier/.test(key);
  const knot=/Kimono|BaseCharacter|Casual2/.test(key);
  const twins=female&&/Casual2|Goblin/.test(key);
  const side=(f.seed&2)?1:-1;
  const long=female&&!soldier&&!twins&&!old;
  const crop=(!female&&!knot&&!old)||soldier;
  const fringeCut=/Casual3|ChefFemale|BlueSoldierFemale/.test(key);
  const braid=long&&!bob&&/Doctor|CasualFemale|SuitFemale/.test(key);
  const fringe=old?.451:.394;
  const cap= (theta:number,v:number):Point=>{
    const c=Math.cos(theta),s=Math.sin(theta);
    const hem=(crop?.159:.106)+.207*c+.043*c*c+.021*Math.sin(3*theta+.61);
    const root=Math.min(fringe,hem+(old?.038:.012));
    const y=root+(.595-root)*Math.sin(v*1.568);
    const [mid,w,d]=headSection(Math.max(y,.065));
    const volume=(.025+.026*Math.sin(v*Math.PI)+.003*Math.cos(theta*15+v*6))*(1-v**8);
    const x=Math.sign(s)*Math.abs(s)**.806*(w+volume);
    const z=Math.sign(c)*Math.abs(c)**.806*(d+volume)+mid-.027*v;
    return [x,y+.064*v*v,z];
  };
  b.patch(54,16,base,strand,(u,v)=>{
    const t=(u-.5)*TAU;
    const [x,y,z]=cap(t,v);
    const dye=mix(dark,base,.53+.22*Math.cos(t*14+v*3)+.24*v);
    return [x,y,z,dye,u*5+.066*Math.sin(v*4),v];
  },true);
  // Turn the bottom edge back into the head, covering the forehead rim.
  b.patch(54,2,dark,strand,(u,v)=>{
    const [x,y,z]=cap((u-.5)*TAU,0);
    const inset=1-.23*(1-v);
    return [x*inset,y+.032*(1-v),z*inset];
  },true);

  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const a=.71+.55*i;
      const p=cap(s*a,.02),q=cap(s*(a+.119),.28),r=cap(s*(a+.26),.66);
      lock(b,[p,[q[0]*1.18,q[1],q[2]*1.14],[r[0]*1.21,r[1]+.036,r[2]*1.25],[s*.045,.623,-.157]],
        .061+(i%2)*.02,i%2===1?base:mix(base,sun,.55),.53);
    }
    const down=bob?-.066:female?.008:.154;
    lock(b,[[s*.168,.483,.175],[s*.336,.414,.205],[s*.269,.232,.203],[s*.264,down,.151]],
      crop?.046:.061,base,.61);
    if(!crop){
      lock(b,[[s*.214,.421,.189],[s*.228,.347,.275],[s*.283,.195,.205],[s*.226,down+.012,.145]],
        .027,sun,.4);
    }
    if((long&&!braid) || twins) {
      const length=twins?.014:bob?-.11:-.278;
      for(let j=0;j<3;j++){
        const ix=.245-.086*j;
        lock(b,[[s*ix,.382,-.085-j*.057],[s*(ix+.139),.26,-.163-j*.061],
          [s*(ix+.044),-.051,-.22-j*.043],[s*(ix-.068),length-j*.024,-.265-j*.052]],
          .084,j===0?base:dark,.53);
      }
    }
  }
  if(long&&!braid) {
    const lower=bob?-.065:-.232;
    b.patch(32,15,dark,strand,(u,v)=>{
      const phi=u*TAU,cut=.013*Math.sin(21*phi)+.063*Math.cos(2*phi);
      const y=lower+.566*v+cut*(1-v);
      const w=.238+.077*Math.sin(v*2.8)-.121*(1-v)**5;
      const z=-.258+.014*Math.sin(4*phi)+.092*v*v;
      return [w*Math.sin(phi),y,z+.132*Math.cos(phi),mix(base,dark,.47+.32*Math.cos(9*phi+v))];
    },true);
  }
  if(braid){
    const s=-side;
    const braidY=(i:number)=>.304-.052*i;
    for (let i=0;i<11;i++) {
      const x=s*(.095+.085*Math.sin(i*.327)+.035*(i%2));
      const y=braidY(i),z=-.342-.047*Math.sin(.54+i*.287);
      const r=.101-.004*i;
      b.oval([x,y,z],[r,r*1.08,r*.91],i%2===0?base:dark,strand,11,(i%2===0?.73:-.73)*s);
    }
    const x=s*.108;
    b.oval([x,-.269,-.324],[.067,.032,.068],accent,silk);
    lock(b,[[x,-.241,-.32],[x,-.318,-.35],[x+.064*s,-.366,-.329],[x+.091*s,-.422,-.282]],.063,base,.84);
  }
  // Short, oblique part above the brow. Keep the visible canthi clear.
  const end=old?.393:.337;
  if(fringeCut){
    for(let i=-3;i<=3;i++) {
      const x=i*.068;
      const y=.31+.037*Math.abs(i)/3+.017*Math.cos(2.23*i);
      const z=.305-.052*i*i/9;
      lock(b,[[x*.46,.56,.073],[x*.91,.507,z+.039],[x,.355,z+.056],[x+.019*side,y,z]],.061,i%2===0?base:sun,.75);
    }
  }else{
  lock(b,[[side*.141,.55,.108],[side*.092,.51,.278],[-side*.246,.478,.338],[-side*.279,end-.045,.174]],.094,base,.65);
  lock(b,[[side*.06,.563,.12],[side*.06,.437,.33],[-side*.157,.42,.345],[-side*.258,end-.029,.238]],.055,sun,.54);
  lock(b,[[side*.098,.52,.127],[side*.093,.44,.316],[side*.219,.439,.294],[side*.256,end-.055,.185]],.066,base,.72);
  if(!old&&!(knot&&female)){
    lock(b,[[side*.041,.461,.293],[side*.014,.387,.345],[-side*.09,.384,.37],[-side*.106,.302,.31]],.033,base,.48);
  }
  }
  if (twins) {
    for(const s of [-1,1]){
      b.oval([s*.274,.508,-.117],[.141,.136,.126],base,strand,15);
      b.oval([s*.294,.489,-.073],[.119,.057,.105],accent,silk,12,-s*.83);
      flower(b,s*.321,.466,.038,.048,0xffcfb4);
    }
  } else if (!crop&&!braid){
    const cy=old?.489:knot?.676:.566, cz=old?-.292:knot?-.142:-.221;
    b.oval([0,cy,cz],[.161,.141,.144],dark,strand,15);
    for(const s of [-1,1]){
      b.oval([s*.056,cy+.024,cz],[.098,.124,.149],base,strand,13,-s*.36);
    }
    b.oval([0,cy-.07,cz],[.173,.05,.161],accent,silk,12);
    b.oval([0,cy-.082,cz],[.18,.013,.165],brass,gold,12);
    if(female || old){
      const endX=side*(old?.287:.297);
      b.sweep([[-endX*.87,cy-.108,cz],[0,cy-.033,cz],[endX,cy+.055,cz]],
        [.002,.012,.012],brass,gold);
      flower(b,endX,cy+.054,cz,.051,mix(accent,0xffcfbe,.49));
      b.sweep([[endX,cy+.025,cz],[endX*1.13,cy-.02,cz],[endX*1.14,cy-.083,cz]],
        [.006,.003,.004],brass,gold,1,5);
      b.oval([endX*1.14,cy-.086,cz],[.014,.025,.014],0xa8e2c9,porcelain,8);
    }
  }
  if(female&&(!twins||old)){
    const x=.262*side;
    b.sweep([[x-.054*side,.471,.242],[x,.438,.268],[x+.046*side,.398,.226]],
      [.003,.011,.004],brass,gold);
    flower(b,x,.425,.291,.053,mix(accent,0xffcfbe,.42));
    flower(b,x+.053*side,.395,.249,.033,0xffebbf);
  }
}
