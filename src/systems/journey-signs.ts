import * as THREE from 'three';
import { color, LANTERN_BASE, PAPER_GLOW, type ColorKey } from '@/content/palette';
import { rubbingFor, type Cut } from '@/content/rubbings';
import { FISH_SPECIES, type FishKind } from '@/content/fish';
import { ENEMIES } from '@/content/enemies';
import { ALTAR_GUARDS } from '@/world/city/liberation';
import { fishStone } from '@/content/spring';
import { bankStone,springLevel } from './wilderness/spring-bank';
import { BOULDER } from './wilderness/stone-shape';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';
import { makeInkMaterial, NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import type { GameContext, System } from '@/game/types';
import {knowsRealm, villageReport, type Journal} from '@/world/journey';
import type { Point } from '@/world/objectives';
import { groundAt, type CityLayout } from '@/world/city/layout';
import { DX,DZ } from '@/world/city/site';
import { ALTAR_SURFACE, travelAltar } from '@/world/city/travel-altar';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import type { InkWell } from '@/world/wilderness/ink-wells';
import { CityScene } from './city/city-scene';
import { WildScene } from './wilderness/wild-scene';
import { WindKite, Streamer } from './wind-kite';
import { EchoWell } from './echo-well';
import type { WindFlight } from '@/shell/journal/wind';

const TAU = Math.PI*2;

/** Small painted carvings with their own local origin, including in the far charts. */
function sculpt(shine=LANTERN_BASE+.25) {
  const g=new GeometryBuilder();
  const pose=new THREE.Matrix4();
  function part(shape:THREE.BufferGeometry,key:ColorKey,x=0,y=0,z=0,lit=false) {
    g.meshSmooth(shape, pose.makeTranslation(x,y,z), color(key)+(lit?shine:0), ALWAYS_COLOR);
    shape.dispose();
  }
  function rod(a:number[],b:number[],radius:number,key:ColorKey,lit=false) {
    const start=new THREE.Vector3().fromArray(a), end=new THREE.Vector3().fromArray(b);
    const axis=end.clone().sub(start);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.clone().normalize());
    const mid=start.lerp(end,0.5);
    part(new THREE.CylinderGeometry(radius,radius,axis.length(),6).applyQuaternion(q),key,mid.x,mid.y,mid.z,lit);
  }
  return {part,rod,build:()=>g.build()};
}

// Nose to +X. The body, each folded fin and the bifurcated tail are cut separately.
// The two inlays have the same vermilion notch through the eye as the paper rubbing.
const pleats:Record<FishKind,ColorKey>={
  minnow:'sky',crucian:'green',carp:'orange',trout:'pink',
  koi:'red',mackerel:'slateTile',seabream:'clayTile',bluefin:'blue',
};
function carving(kind:'dark'|'sun'|'guide'|'tail'|'bank',paper?:FishKind) {
  const guide=kind==='guide'||kind==='tail';
  const {part,rod,build}=sculpt(guide?PAPER_GLOW:undefined);
  const dark=kind==='dark';
  const body=dark?'slateTile':paper==='bluefin'||paper==='mackerel'?'sky':paper==='carp'?'yellow':'cream';
  const stripe=dark?'sky':guide?paper?pleats[paper]:'red':'orange';
  const relief=(points:number[][],key:ColorKey,lit=false) => {
    const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    part(new THREE.ExtrudeGeometry(shape,{depth:0.035,bevelEnabled:false}),key,0,0,-0.018,lit);
  };
  if(kind!=='guide') {
    // The free tail rotates about the base of the fork.
    const base=kind==='tail'?0:-0.35;
    for(const s of [-1,1]) {
      relief([[base+0.06,0],[base-0.09,s*0.095],[base-0.32,s*0.21],[base-0.25,s*0.065],[base-0.15,0]],stripe,guide);
      rod([base,0,0],[base-0.215,s*0.11,0],0.018,body);
    }
    if(kind==='tail') return build();
  }
  relief([[-0.25,0.08],[-0.32,0.21],[-0.1,0.19],[0.15,0.1]],stripe,guide);
  relief([[-0.2,-0.045],[-0.31,-0.16],[-0.08,-0.11]],stripe,guide);
  const oval=(x:number,y:number,z:number,rx:number,ry:number,rz:number,key:ColorKey,lit=false)=>
    part(new THREE.SphereGeometry(1,14,9).scale(rx,ry,rz),key,x,y,z,lit);
  oval(0.05,0,0,0.39,0.148,0.115,body,guide);
  oval(-0.24,0,0,0.15,0.068,0.054,body,guide);
  for(const s of [-1,1]){
    oval(0.305,0.025,0.085*s,0.056,0.056,0.014,stripe);
    oval(0.31,0.025,0.096*s,0.033,0.033,0.016,'ink');
    oval(0.32,0.032,0.11*s,0.012,0.012,0.007,'cream',true);
    part(new THREE.OctahedronGeometry(1).scale(0.145,0.042,0.041).rotateZ(0.56),stripe,0.061,-0.09,s*0.112,guide);
    for(let i=0;i<4;i++){
      const z=s*(0.092 - Math.max(0,i-1)*0.008);
      if(paper==='mackerel') part(new THREE.BoxGeometry(.028,.133,.028).rotateZ(.32),stripe,.12-i*.091,.05,z);
      else if(paper==='koi') oval(.14-i*.12,i%2?.065:0,z,.063,.066,.034,stripe);
      else if(paper==='trout') for(let j=0;j<2;j++) oval(.13-i*.091-j*.045,.052-j*.061,z*1.18,.022,.022,.018,stripe);
      else oval(0.12-i*0.091,0.061,z,0.04,0.033,0.012,stripe);
    }
  }
  if(kind==='bank'){
    part(new THREE.CylinderGeometry(.24,.31,.105,10).scale(1,.96,.42),'stone',0,-.15,0);
    for (const s of [-1,1]){
      rod([.22,.027,s*.102],[.426,.027,s*.062],.011,'red');
      rod([-.15,.055,s*.117],[.12,.055,s*.117],.011,'teal');
    }
    part(new THREE.OctahedronGeometry(.048),'yellow',.305,.025,.116,true);
    part(new THREE.OctahedronGeometry(.048),'yellow',.305,.025,-.116,true);
  }else if(!guide) {
    // A recessed border is visible even in the white glare of the sun court.
    part(new THREE.CylinderGeometry(1,1,.078,28).rotateX(Math.PI/2).scale(.88,.26,1),dark?'stone':'slateTile',0,0,-.044);
    for(const s of [-1,1]) rod([s*0.72,0.025,0],[s*0.86,0.025,0],0.023,'red');
  }
  return build();
}

/** A hand-made paper light. Thin bamboo ribs follow the lantern's profile and
 * leave the diamond-shaped translucent window clear. The hook is at the origin. */
function lamp(home:boolean) {
  const {part,rod,build}=sculpt();
  const trim=home?'teal':'red';
  const ring=[[0,-0.7],[0.138,-0.659],[0.208,-0.581],[0.24,-0.475],[0.235,-0.34],[0.2,-0.264],[0.14,-0.194],[0,-0.19]];
  part(new THREE.LatheGeometry(ring.map(([r,y])=>new THREE.Vector2(r,y)),16),home?'cream':'orange',0,0,0,true);
  for(const y of [-0.675,-0.196]) {
    part(new THREE.CylinderGeometry(0.157,0.157,0.066,16),trim,0,y,0);
    part(new THREE.CylinderGeometry(0.163,0.163,0.019,16),'yellow',0,y,0,true);
  }
  for(let i=0;i<8;i++) {
    const a=TAU*(i+0.5)/8;
    const rows=ring.slice(1,-1).map(([r,y])=>[Math.sin(a)*(r!+0.003),y!,Math.cos(a)*(r!+0.003)]);
    for(let j=1;j<rows.length;j++) rod(rows[j-1]!,rows[j]!,0.009,home?'brown':'clayTile');
  }
  for(let i=0;i<4;i++) {
    const a=i*TAU/4;
    part(new THREE.OctahedronGeometry().scale(.083,.14,.043).rotateY(a),'yellow',.233*Math.sin(a),-.434,.233*Math.cos(a),true);
  }
  rod([0,-0.17,0],[0,0.023,0],0.013,'bark');
  rod([0,-0.69,0],[0,-0.805,0],0.014,trim);
  part(new THREE.OctahedronGeometry(.048),'yellow',0,-0.775,0,true);
  if(home) lampTails(part,trim);
  return build();
}
function lampTails(part:ReturnType<typeof sculpt>['part'],trim:ColorKey) {
  for(const s of [-1,1])
    part(new THREE.CylinderGeometry(.017,.037,.19,6).rotateZ(.16*s),trim,.025*s,-.883,0);
}
function looseEnds(){
  const {part,build}=sculpt();
  lampTails(part,'red');
  return build();
}
function envelope(){
  const {rod,part,build}=sculpt();
  rod([0,0,0],[0,-.22,0],.009,'red');
  for(const s of [-1,1])rod([0,-.11,0],[.101*s,-.18,0],.009,'red');
  part(new THREE.BoxGeometry(.353,.217,.023),'cream',0,-.274,0);
  for(const z of [-.015,.015]){
    for(const dx of [-.161,.161])rod([dx,-.18,z],[0,-.288,z],.01,'bark');
    part(new THREE.BoxGeometry(.067,.067,.019).rotateZ(.78),'red',0,-.289,z);
    part(new THREE.BoxGeometry(.019,.019,.024).rotateZ(.78),'yellow',0,-.289,z,true);
  }
  return build();
}
function hook() {
  const {part,rod,build}=sculpt();
  part(new THREE.CylinderGeometry(.056,.092,3.54,8),'bark',0,1.32,0);
  for(const y of [.29,2.48,3.04]) part(new THREE.CylinderGeometry(.085,.094,.075,8),'red',0,y,0);
  part(new THREE.CylinderGeometry(.214,.266,.48,7),'rock',0,.01,0);
  rod([0,2.42,0],[0,2.9,.45],.035,'brown');
  rod([0,2.92,-.2],[0,2.92,.98],.055,'bark');
  return build();
}

// Broken concentric ripples. Each one is emitted where the fish really was and
// left behind as it turns away. Never swim a highlight along with the shoal.
function ripple(){
  const {part,build}=sculpt();
  for(const [a,b] of [[.1,.72],[1.32,1.68],[3.48,.55],[4.38,1.22]] as const) {
    part(new THREE.TorusGeometry(1,.038,5,14,b).rotateZ(a).rotateX(-Math.PI/2),'cream',0,0,0,true);
  }
  return build();
}

/** Narrow strokes, with a slight swell in the middle, sink under the surface
 * at each end of the pulse. No complete rings or steady aiming reticle. */
function eddy(){
  const {part,build}=sculpt();
  for(const [turn,sweep,radius,width,paint] of [
    [.12,.82,1,.016,'cream'],[1.35,.26,.98,.022,'sky'],
    [2.62,.9,.94,.019,'cream'],[3.17,.55,1.06,.015,'sky'],
    [4.56,1.1,1,.011,'cream'],[5.4,.42,1.1,.019,'sky'],
  ] as const){
    const g=new THREE.RingGeometry(.9,1,18,1,turn,sweep);
    const p=g.getAttribute('position');
    for(let i=0;i<p.count;i++) {
      const t=(i%19)/18, a=turn+sweep*t;
      const lift=Math.sin(t*Math.PI);
      const r=radius+(i<19?-1:1)*lift*width+.014*Math.sin(a*14);
      p.setXYZ(i,r*Math.cos(a),r*Math.sin(a),.018*lift);
    }
    part(g.rotateX(-Math.PI/2),paint);
  }
  return build();
}
/** Sit in the tapered wall below the first bevel of buildWell. Two faces,
 * so the seal is legible from either lane leading to the village square. */
function wellSeal(realm:number) {
  const {rod,part,build}=sculpt();
  const ground:ColorKey=realm===0?'blue':realm===1?'red':'slateTile';
  for(const side of [-1,1]){
    const z=1.164*side;
    const y=.51;
    part(new THREE.CylinderGeometry(.237,.237,.124,16).rotateX(Math.PI/2),ground,0,y,1.086*side);
    part(new THREE.TorusGeometry(.222,.019,5,16),'yellow',0,y,z,true);
    if(realm===0){
      part(new THREE.TorusGeometry(.116,.022,6,12,Math.PI),'cream',0,y+.012,z,true);
      for(const dx of [-.116,.116]) rod([dx,y+.013,z],[dx,y-.102,z],.02,'cream');
      part(new THREE.OctahedronGeometry().scale(.046,.074,.041),'yellow',0,y-.03,z,true);
    }else if(realm===1){
      part(new THREE.CylinderGeometry(.066,.066,.025,10).rotateX(Math.PI/2),'yellow',0,y,z,true);
      for(let i=0;i<8;i++){
        const dx=Math.cos(i*Math.PI/4),dy=Math.sin(i*Math.PI/4);
        rod([dx*.1,y+dy*.1,z],[dx*.166,y+dy*.166,z],.016,'cream');
      }
    }else{
      part(new THREE.TorusGeometry(.107,.033,6,16,Math.PI*1.46).rotateZ(1.42),'cream',0,y,z,true);
      part(new THREE.OctahedronGeometry().scale(.04,.065,.034),'yellow',side*.096,y+.085,z,true);
    }
  }
  return build();
}

function waterline(){
  const {rod,part,build}=sculpt();
  for(const sign of [-1,1]){
    // Follow both slopes of the cut stone, with a little gold left in the chip.
    rod([0,.901,1.26*sign],[0,1.046,1.12*sign],.029,'red');
    rod([0,1.046,1.12*sign],[0,.901,.98*sign],.029,'red');
    part(new THREE.OctahedronGeometry().scale(.051,.034,.043),'yellow',0,1.056,1.126*sign,true);
    for(const side of [-1,1]) {
      const u=.22*side;
      rod([u,.922,1.19*sign],[u,1.044,1.075*sign],.015,'bark');
    }
  }
  return build();
}
function glints(){
  const {part,build}=sculpt();
  for(let i=-3;i<=3;i++){
    const w=(4-Math.abs(i))*.044;
    part(new THREE.OctahedronGeometry().scale(w,.012,.026),i%2?'orange':'yellow',.046*Math.sin(5*i),0,i*.084,true);
  }
  return build();
}
function stone(){
  const {part,rod,build}=sculpt();
  part(new THREE.CylinderGeometry(.93,1,.66,9).scale(1,1,.78),'rock',0,-.33,0);
  part(new THREE.CylinderGeometry(.82,.89,.05,9).scale(1,1,.77),'slateTile',0,.018,0);
  for(const sign of [-1,1]) rod([sign*.61,.05,0],[sign*.774,.05,0],.018,'red');
  return build();
}
function cutStoneFace(cut:Cut,moon:boolean){
  const {part,build}=sculpt();
  const mat=moon?'sky':'sand';
  const height=moon?.061:.053;
  for(const line of cut.strokes??[]){
    for(let i=1;i<line.length;i++){
      const [x0,z0]=line[i-1]!, [x1,z1]=line[i]!;
      const size=Math.hypot(x1-x0,z1-z0)*.013;
      const shape=new THREE.BoxGeometry(size+.016,.014,.032).rotateY(-Math.atan2(z1-z0,x1-x0));
      part(shape,mat,(x0+x1)*.0065,height,(z0+z1)*.0065,moon);
    }
  }
  for(const [x,z,r] of cut.spots??[]) {
    part(new THREE.SphereGeometry(1,10,6).scale(r*.012,.021,r*.013),mat,x*.013,height,z*.013,moon);
  }
  return build();
}
// The guard's seal is a solid knot with crossed strands. Its tassels hang
// above the health bar, and ordinary depth testing keeps it behind roofs.
function fleck(lit:boolean) {
  const {part,build}=sculpt(PAPER_GLOW);
  for(let i=0;i<(lit?1:8);i++){
    const a=i*TAU/8,x=lit?0:1.98*Math.sin(a),z=lit?0:1.98*Math.cos(a);
    part(new THREE.OctahedronGeometry(1).scale(.116,.032,.079).rotateY(a),'yellow',x,0,z,lit);
    part(new THREE.OctahedronGeometry(1).scale(.064,.022,.048).rotateY(a),'cream',x,.021,z,lit);
  }
  return build();
}
function guardKnot() {
  const {part,rod,build}=sculpt();
  for (const side of [-1,1]) {
    rod([0,.21,0],[side*.16,0,0],.041,'red',true);
    rod([side*.16,0,0],[0,-.18,0],.041,'red',true);
    rod([side*.014,-.16,0],[side*.058,-.30,.02],.031,'red',true);
    rod([0,.2,.037],[side*.15,0,.037],.012,'orange',true);
    part(new THREE.SphereGeometry(.044,7,5),'orange',side*.16,0,0,true);
  }
  part(new THREE.OctahedronGeometry(.088),'yellow',0,.01,.012,true);
  return build();
}

type GuideState={target?:Point; guiding?:boolean};
type Notes = {book:Journal;canAnchor:boolean;watching?:Point & {alarm:boolean};readonly night:boolean;wind?:{flight?:WindFlight}};

/** Local, purely visual. Attach to the current scene, so an instance or arena can
 * never inherit a sign. The two lights are independent and can share the same beam. */
export class JourneySigns implements System {
  readonly id='journey-signs';
  readonly presentationOnly=true;
  private root=new THREE.Group();
  private material=makeInkMaterial({shadeBias:0.09});
  private mesh(name:string,geometry:THREE.BufferGeometry,parent:THREE.Object3D=this.root) {
    const m=new THREE.Mesh(geometry,this.material);
    m.name='journey:'+name;
    m.layers.set(NO_SHADOW_LAYER);
    parent.add(m);
    return m;
  }
  private home=this.mesh('anchor',lamp(true));
  private ferryLamp=this.mesh('ferry',lamp(true));
  private letter=this.mesh('letter',lamp(false));
  private loose=this.mesh('loose-ends',looseEnds(),this.letter);
  private mail=this.mesh('mail',envelope(),this.letter);
  private post=this.mesh('post',hook());
  private bright=this.mesh('sun',carving('sun'));
  private ink=this.mesh('pool',carving('dark'));
  private gilding=this.mesh('gilding',fleck(false));
  private ember=this.mesh('last-glint',fleck(true));
  private bank=this.mesh('bank-fish',carving('bank'));
  private eddies=[0,1].map(()=>this.mesh('spring-ripple',eddy()));
  private poolLevel=0;
  private lead=this.mesh('paper-fish',carving('guide'));
  private knots=ALTAR_GUARDS.map((_,i)=>this.mesh('guard-'+i,guardKnot()));
  private tail=this.mesh('tail',carving('tail'),this.lead);
  private little=this.mesh('reply-fish',carving('guide','carp'));
  private fin=this.mesh('reply-tail',carving('tail','carp'),this.little);
  private replyKind:FishKind='carp';
  private replyAspect=1;
  private nick=this.mesh('water-datum',waterline());
  private memory: EchoWell;
  private seals=[0,1,2].map(i=>this.mesh('seal-'+i,wellSeal(i),this.nick));
  private reflection=this.mesh('lamp-reflection',glints());
  private base=this.mesh('rubbing',stone());
  private sunlight=this.mesh('sun-cut',cutStoneFace(rubbingFor(0).sun,false),this.base);
  private moonlight=this.mesh('moon-cut',cutStoneFace(rubbingFor(0).moon,true),this.base);
  private carved=0;
  private waves=Array.from({length:3},()=>({ring:this.mesh('glint',ripple()),age:1}));
  private waveIn=0;
  private paper?:FishKind;
  private kite?:WindKite;
  private readonly kiteAnchor=new THREE.Vector3();
  private tassels?:Streamer[];
  private aspect=1;
  private atSpring?:InkWell;
  private t=0;
  private groundTime=0;
  private altitude=0;
  private lastBearing=0;
  constructor(private ctx:GameContext,private notes:Notes,private guide:GuideState) {
    this.memory=new EchoWell(this.nick,ctx);
    this.root.name='journey:signs';
    this.tail.position.x=-.35;
    this.fin.position.x=-.35;
    // Tie both loose ends around the letter. The seal is visible on either bank.
    this.mail.position.set(0,-.681,0);
  }
  private atWell(l:CityLayout,light:THREE.Mesh,side:number) {
    const {x,z}=l.square;
    light.position.set(x+.828*side,groundAt(l,x,z)+2.17,z);
    light.scale.setScalar(.94);
    light.visible=true;
  }
  private lamps(city?:CityLayout) {
    const {lamp,errand:e}=this.notes.book;
    const post=this.notes.book.letter;
    this.mail.visible=!!e?.reply && (!post || (!!post.to && !post.opened));
    this.loose.visible=!this.mail.visible;
    this.mail.rotation.set(-.047+.055*Math.sin(this.t*2.3),.32*Math.sin(this.t*1.7),.08*Math.cos(this.t*2));
    // A gate can be approached from the country before the city scene takes over.
    const here=(id:string)=>city?.id===id?city:!city?this.ctx.cities.byId(id):undefined;
    const p=this.ctx.player.position;
    if(city && Math.hypot(city.square.x-p.x,city.square.z-p.z)<45) {
      const {x,z}=city.square, y=groundAt(city,x,z);
      this.nick.position.set(x,y,z);
      this.nick.visible=true;
      const mark=this.notes.book.marks.find(m=>m.city===city.id && knowsRealm(this.ctx.state,m.realm));
      for(const [i,seal] of this.seals.entries()) seal.visible=mark?.realm===i;
      const reflected=mark && this.notes.book.sights?.includes(mark.realm) && Math.hypot(x-p.x,z-p.z)<14;
      this.memory.show(reflected?mark.realm:undefined,this.t,this.notes.night);
      const atHome=lamp?.city===city.id && this.notes.canAnchor;
      const answered=e?.city===city.id && (e.at==='well' || e.reply==='water');
      if(atHome || answered) {
        this.reflection.position.set(x+(answered?.43:-.43)+.03*Math.sin(this.t*2),y+.416,z);
        this.reflection.scale.x=1+.24*Math.sin(this.t*4);
        this.reflection.visible=true;
      }
    }
    if(lamp && this.notes.canAnchor) {
      const l=here(lamp.city);
      if(l && Math.hypot(l.square.x-p.x,l.square.z-p.z)<95) this.atWell(l,this.home,-1);
    }
    if(e?.at===undefined) return;
    const l=here(e.city);
    if(!l) return;
    if(e.at==='well'){
      if(Math.hypot(l.square.x-p.x,l.square.z-p.z)<95) this.atWell(l,this.letter,1);
      return;
    }
    const g=l.gates[e.at];
    if(!g) return;
    const dx=DX[g.dir]!,dz=DZ[g.dir]!;
    const x=l.ox+(g.ix+.5)*l.cell+dx*3.5+dz*2.6;
    const z=l.oz+(g.iz+.5)*l.cell+dz*3.5-dx*2.6;
    if(Math.hypot(x-p.x,z-p.z)>110) return;
    const y=groundAt(l,x,z);
    this.post.position.set(x,y,z);
    this.post.rotation.y=Math.atan2(-dz,dx);
    this.letter.rotation.y=this.post.rotation.y;
    this.letter.position.set(x-.8*dz,y+2.91,z+.8*dx);
    this.letter.scale.setScalar(1.31);
    this.letter.visible=this.post.visible=true;
  }
  private showWater(dt:number){
    const f=this.notes.watching;
    this.waveIn-=dt;
    for(const w of this.waves){
      if(w.age>=1 && f && this.waveIn<=0){
        w.age=0;
        w.ring.position.set(f.x,WATER_LEVEL+.052,f.z);
        w.ring.rotation.y=this.t;
        this.waveIn=f.alarm?.34:.62;
      }
      w.age+=dt*.78;
      w.ring.visible=w.age<1;
      if(w.ring.visible){
        const size=.28+w.age*.91;
        w.ring.scale.set(size,Math.sin(Math.PI*w.age)*1.3,size);
      }
    }
  }
  private showStone(s:WildScene) {
    const seat=s.rubbing();
    if(!seat) return;
    const {ruin:r,x,y,z}=seat;
    this.base.position.set(x,y,z);
    this.base.visible=true;
    const both=this.notes.book.stones.some(mark=>mark.id===r.id && mark.light==='both');
    const dark=this.notes.night;
    if(this.carved!==r.template) {
      this.carved=r.template;
      this.sunlight.geometry.dispose();
      this.moonlight.geometry.dispose();
      const mark=rubbingFor(this.carved);
      this.sunlight.geometry=cutStoneFace(mark.sun,false);
      this.moonlight.geometry=cutStoneFace(mark.moon,true);
    }
    this.sunlight.visible=both || !dark;
    this.moonlight.visible=both || dark;
  }
  private refold(body:THREE.Mesh,tail:THREE.Mesh,kind?:FishKind){
    const species=FISH_SPECIES.find(s=>s.key===kind);
    tail.scale.x=species?.tail ?? 1;
    body.geometry.dispose();
    tail.geometry.dispose();
    body.geometry=carving('guide',kind);
    tail.geometry=carving('tail',kind);
    return species ? .35+.65*species.height : 1;
  }
  private cutStone(s:CityScene|WildScene) {
    if(s instanceof CityScene) {
      const a=travelAltar(s.layout);
      if(!a || Math.hypot(a.x-this.ctx.player.position.x,a.z-this.ctx.player.position.z)>60) return;
      const fish=s.completed||s.peaceful?this.bright:this.ink;
      fish.position.set(a.x-1.05*Math.sin(a.yaw),a.y+ALTAR_SURFACE+.054,a.z-1.05*Math.cos(a.yaw));
      fish.rotation.set(-Math.PI/2,a.yaw,0,'YXZ');
      fish.scale.set(1.42,1.42,.53);
      fish.visible=true;
      const report=fish===this.ink && villageReport(this.notes.book,s.layout.id);
      if(report && report.vigil){
        const phase=(this.t%5.6)*2;
        this.gilding.position.set(a.x,a.y+ALTAR_SURFACE+.041,a.z);
        this.gilding.rotation.y=a.yaw;
        this.gilding.visible=true;
        if(phase<8){
          const i=Math.floor(phase),angle=a.yaw+i*TAU/8;
          this.ember.position.set(a.x+1.98*Math.sin(angle),a.y+ALTAR_SURFACE+.047,a.z+1.98*Math.cos(angle));
          this.ember.rotation.y=angle;
          this.ember.scale.setScalar(1.06+.28*Math.sin(Math.PI*(phase-i)));
          this.ember.visible=true;
        }
      }
    } else {
      const w=s.nearbySpring();
      if(!w) return;
      if(this.atSpring!==w){
        this.atSpring=w;
        // Perch it on the actual high point of the largest bank stone.
        // The stone survives a cleansing or a change of control.
        const height=this.ctx.wilderness.heightAt;
        this.poolLevel=springLevel(w,height);
        const {a,size,x,y,z,turn:rotation}=bankStone(w,fishStone(w.seed),this.poolLevel,height);
        const verts=BOULDER.getAttribute('position'), peak=new THREE.Vector3(0,-Infinity,0);
        for(let k=0;k<verts.count;k++){
          _aim.fromBufferAttribute(verts,k);
          _aim.x*=1.2; _aim.y*=.8;
          _aim.applyEuler(rotation);
          if(_aim.y>peak.y)peak.copy(_aim);
        }
        const h=y+size*peak.y;
        this.bank.position.set(x+peak.x*size,h+size*.34,z+peak.z*size);
        this.bank.rotation.y=-a+Math.PI/2;
        this.bank.scale.setScalar(size*1.98);
      }
      this.bank.visible=true;
      if(this.ctx.state.cleansed.has(w.id)||s.nearbyInkWell()?.id===w.id) {
        for (const [i,ring] of this.eddies.entries()) {
          const phase=(this.t*.37+.32*i)%1;
          const r=.11+.98*phase;
          ring.visible=true;
          ring.position.set(w.x-.19,this.poolLevel-.022+.031*Math.sin(Math.PI*phase),w.z+.12);
          ring.scale.set(r,1,r*.92);
          ring.rotation.y=this.t*.07+2.3*i;
        }
      }
    }
  }
  private showGuide(dt:number,l?:CityLayout) {
    const {target:q,guiding}=this.guide;
    const p=this.ctx.player, pos=p.position;
    if(!guiding || !q || this.notes.watching || p.flying || p.gliding || p.resting || !this.ctx.combat.alive || this.ctx.input.suspended) return false;
    if(this.paper!==this.notes.book.paper){
      this.paper=this.notes.book.paper;
      this.aspect=this.refold(this.lead,this.tail,this.paper);
    }
    const dx=q.x-pos.x,dz=q.z-pos.z;
    const d=Math.hypot(dx,dz);
    if(d<2.3) return false;
    const heading=Math.atan2(-dz,dx);
    const turn=heading-this.lastBearing;
    // Sweep through a bend, without cutting the corner when the bearing changes sharply.
    this.lastBearing=this.lead.visible?this.lastBearing+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*9)):heading;
    const phase=this.t*3.6;
    const len=Math.min(d-.5,4.5+Math.sin(this.t*1.9)*.62);
    const sway=Math.sin(phase)*.23;
    const x=pos.x+(dx*len+dz*sway)/d,z=pos.z+(dz*len-dx*sway)/d;
    if((this.groundTime-=dt)<=0 || !this.lead.visible) {
      this.groundTime=.09;
      this.altitude=l ? groundAt(l,x,z) : Math.max(WATER_LEVEL,this.ctx.scenes.active.physics.ground?.(x,z) ?? pos.y);
    }
    const y=Math.max(pos.y-1.5,this.altitude)+.95+Math.sin(phase*.72)*.13;
    if(y-pos.y>3.2) return false;
    // Clip the swim to the player's side of any building or steep bank.
    _aim.set(x,y,z);
    _ray.copy(_aim).sub(p.eye);
    const span=_ray.length();
    const hit=this.ctx.scenes.active.physics.raycast(p.eye,_ray.normalize(),span);
    if(hit) {
      if(hit.dist<2) return false;
      _aim.copy(p.eye).addScaledVector(_ray,hit.dist-.45);
    }
    if(this.lead.visible && this.lead.position.distanceToSquared(_aim)<12) {
      this.lead.position.lerp(_aim,1-Math.exp(-dt*15));
    }else this.lead.position.copy(_aim);
    this.lead.rotation.set(.16*Math.cos(phase),this.lastBearing+.24*Math.cos(phase),.11*Math.cos(.72*phase),'YXZ');
    this.lead.scale.setScalar(.78*Math.min(1,(d-2.3)/1.55));
    this.lead.scale.y*=this.aspect;
    this.tail.rotation.y=.52*Math.sin(phase*1.8);
    if(this.notes.book.letter?.paired){
      const kind=this.notes.book.letter.fish??'carp';
      if(kind!==this.replyKind){
        this.replyKind=kind;
        this.replyAspect=this.refold(this.little,this.fin,kind);
      }
      // The smaller fish trails a turn, then catches the leader. Sweep its own
      // sightline so it cannot swim through a gatepost on the inside of a bend.
      const side=.50+.29*Math.cos(phase*.66), back=.61+.27*Math.sin(phase*.8);
      _aim.copy(this.lead.position);
      _aim.x+=(-dx*back+dz*side)/d;
      _aim.z+=(-dz*back-dx*side)/d;
      _aim.y+=.28+.17*Math.sin(phase*1.21);
      _ray.copy(_aim).sub(p.eye);
      const range=_ray.length();
      if(range>1.3 && !this.ctx.scenes.active.physics.raycast(p.eye,_ray.normalize(),range)){
        this.little.visible=true;
        this.little.position.copy(_aim);
        this.little.scale.setScalar(.63*this.lead.scale.x);
        this.little.scale.y*=this.replyAspect;
        this.little.rotation.set(.16*Math.cos(phase),this.lastBearing+.32*Math.sin(phase*1.1),.13*Math.sin(phase),'YXZ');
        this.fin.rotation.y=.62*Math.sin(phase*2.3);
      }
    }
    return true;
  }
  private showGuards(s:CityScene|WildScene){
    const {combat,state,player}=this.ctx;
    const show=s instanceof CityScene && combat.alive && !state.observing &&
      !state.infectedAt && !s.completed && !s.peaceful && this.notes.book.focus!=='roam';
    for (const [index,knot] of this.knots.entries()) {
      knot.visible=false;
      if(!show)continue;
      const at=s.monsters.group.positionOf('altar:'+index);
      if(!at)continue;
      const d=player.position.distanceTo(at);
      if(d>45)continue;
      knot.visible=true;
      const height=ENEMIES[ALTAR_GUARDS[index]!]!.height;
      knot.position.copy(at);
      knot.position.y+=height+Math.max(.93,d*.068)+.055*Math.sin(this.t*2.8+index);
      knot.rotation.set(0,player.yaw,.074*Math.sin(this.t*2.3+index),'YXZ');
      knot.scale.setScalar(Math.min(1,(45-d)/6)*Math.max(.58,d*.09));
    }
  }

  private showWind() {
    const {book,wind,night}=this.notes;
    if(wind?.flight){
      if(!this.kite){
        this.kite=new WindKite();
        this.root.add(this.kite.root);
      }
      this.kite.root.visible=true;
      const {position,eye}=this.ctx.player;
      // The kite belongs to the player, not to a turning first-person camera.
      this.kite.update(wind.flight.grip,this.kiteAnchor.set(position.x,eye.y,position.z),night);
    }else if(this.kite)this.kite.root.visible=false;
    if(book.ribbon===undefined && book.letter?.tie===undefined && !this.tassels)return;
    this.tassels??=[this.lead,this.home,this.ferryLamp,this.little].map(at=>{
      const fish=at===this.lead||at===this.little;
      const trim=new Streamer(fish);
      at.add(trim.root);
      if(fish)trim.root.position.set(-.39,-.03,0);
      else trim.root.position.y=-.80;
      trim.root.scale.setScalar(fish?.8:.60);
      return trim;
    });
    for(const [i,trim] of this.tassels.entries()){
      if(!trim.root.parent?.visible)continue;
      const ribbon=trim.root.parent===this.little?book.letter?.tie:book.ribbon;
      if(ribbon===undefined)trim.root.visible=false;
      else trim.update(book,this.t+.43*i,night,ribbon);
    }
  }

  update(dt:number) {
    const s=this.ctx.scenes.active;
    if(this.root.parent!==s.root) {
      s.root.add(this.root);
      this.atSpring=undefined;
      for(const wave of this.waves) wave.age=1;
      this.lead.visible=false;
    }
    this.root.visible=s instanceof CityScene || s instanceof WildScene;
    if(!(s instanceof CityScene || s instanceof WildScene)) return;
    this.t+=dt;
    this.home.visible=this.letter.visible=this.post.visible=this.ink.visible=this.bright.visible=this.bank.visible=false;
    this.nick.visible=this.base.visible=this.reflection.visible=false;
    this.gilding.visible=this.ember.visible=false;
    const ferry=this.ctx.scenes.ferry;
    this.ferryLamp.visible=!!ferry && s instanceof WildScene;
    if(ferry && this.ferryLamp.visible) {
      const {pos,yaw}=ferry;
      const d=this.ctx.player.position.distanceTo(pos);
      this.ferryLamp.scale.setScalar(Math.max(0,Math.min(1,(14-d)/3)));
      this.ferryLamp.position.set(pos.x-1.5*Math.cos(yaw)-1.45*Math.sin(yaw),
        pos.y+2.16+.11*Math.sin(this.t*1.7),pos.z+1.5*Math.sin(yaw)-1.45*Math.cos(yaw));
      this.ferryLamp.rotation.set(.06*Math.cos(this.t*1.6),yaw+.19*Math.cos(this.t),.12*Math.sin(this.t*1.3));
    }
    for(const ring of this.eddies)ring.visible=false;
    this.showWater(dt);
    if(s instanceof WildScene) this.showStone(s);
    const city=s instanceof CityScene?s.layout:undefined;
    this.letter.rotation.y=0;
    this.lamps(city);
    this.home.rotation.z=.054*Math.sin(this.t*2.2);
    this.letter.rotation.z=.074*Math.sin(this.t*2.35+1.5);
    this.little.visible=false;
    this.cutStone(s);
    this.showGuards(s);
    this.lead.visible=!this.notes.wind?.flight && this.showGuide(dt,city);
    this.showWind();
  }
  dispose() {
    this.memory.dispose();
    this.kite?.dispose();
    this.tassels?.forEach(trim=>trim.dispose());
    this.root.removeFromParent();
    this.root.traverse(obj=>{ if(obj instanceof THREE.Mesh) obj.geometry.dispose(); });
    this.material.dispose();
  }
}
const _aim=new THREE.Vector3(),_ray=new THREE.Vector3();
