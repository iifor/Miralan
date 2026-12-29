import type { GLTF } from '@/engine/render/gltf-loader';
import type { Pose } from './monster-figure';

// The actor owns the phase. The mesh drawn this frame may be a pooled
// skeleton or a row in an instanced batch, even during the same attack.
export type BeastClip = 'Idle'|'Walk'|'Run'|'Jump'|'Flying'|'Attack'|'Hit'|'Death';
type Cycle = Record<BeastClip,number>;
const periods=new WeakMap<GLTF,Cycle|null>();
export function bestiaryCycle(source:GLTF) {
  if (!periods.has(source)){
    const rig=source.scene.getObjectByName('Body')?.userData;
    const cycle=rig?.inkForm ? Object.fromEntries(source.animations.map(clip=>
      [clip.name.slice(clip.name.lastIndexOf('_')+1),clip.duration])) as Cycle : null;
    periods.set(source,cycle);
  }
  return periods.get(source);
}
export class BeastMotion {
  clip:BeastClip='Idle';
  phase=0;
  previous:BeastClip='Idle';
  previousPhase=0;
  previousWeight=0;
  private transition=-Infinity;
  private duration=.12;
  private jump?:number;
  private last?:number;
  private lastWalk=0;
  private rate=0;
  private carry=0;
  constructor(readonly cycle:Cycle,readonly id:number){}
  update(p:Pose){
    const airborne=!!this.cycle.Flying;
    if (p.air&&!airborne)this.jump??=p.t;
    else this.jump=undefined;
    const clip:BeastClip=p.dying>=0?'Death':p.hurt>0?'Hit':p.attack>=0?'Attack':
      this.jump!==undefined?'Jump':airborne&&p.stride>.1?'Flying':p.stride>.8?'Run':p.stride>.1?'Walk':'Idle';
    // Gait is tied to ground distance, breathing and wing beats to time.
    // Nearby individuals should not all blink on the same frame.
    const cycle=clip==='Walk'||clip==='Run'?p.walk/(2*Math.PI):p.t/this.cycle[clip]+this.id*.381966;
    const phase=clip==='Death'?p.dying:clip==='Attack'?p.attack:clip==='Hit'?1-p.hurt:
      clip==='Jump'?(p.t-this.jump!)/this.cycle.Jump:cycle-Math.floor(cycle);
    const dt=Math.min(.1,Math.max(0,p.t-(this.last??p.t)));
    if(this.last===undefined||p.t<this.last||p.t-this.last>.3){
      this.transition=-Infinity;
    }else if(this.clip!==clip){
      if(this.previousWeight<=.5){
        this.previous=this.clip;
        this.previousPhase=this.phase;
        this.carry=this.clip==='Walk'||this.clip==='Run'?this.rate:
          this.clip==='Idle'||this.clip==='Flying'?1/this.cycle[this.clip]:0;
      }
      this.transition=p.t;
      this.duration=clip==='Hit'?.087:clip==='Attack'?.148:clip==='Death'?.129:.142;
    }
    const t=Math.min(1,(p.t-this.transition)/this.duration);
    this.previousWeight=this.previous===clip?0:1-t*t*(3-2*t);
    // Carry the outgoing gait through the arc. Cutting to a held apex
    // makes a leaping actor drop vertically on an attack or flinch.
    if(this.previousWeight>0){
      const advance=this.carry*dt*(1-t*t);
      this.previousPhase=(this.previousPhase+advance)%1;
    }
    if(dt>0)this.rate=Math.min(4,Math.max(0,(p.walk-this.lastWalk)/(2*Math.PI*dt)));
    this.lastWalk=p.walk;
    this.clip=clip;
    this.phase=Math.max(0,Math.min(.99999,phase));
    this.last=p.t;
    return this;
  }
}
