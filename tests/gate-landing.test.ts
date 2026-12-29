import {describe,it,expect,vi} from 'vitest';
import {Scene,Group,Vector3} from 'three';
import {createWilderness,townDistance} from '@/world/wilderness/generator';
import {generateCity,townLayout} from '@/world/city/layout';
import {WET} from '@/world/city/site';
import {cityStates} from '@/world/state';
import {continentGatesOf} from '@/world/planet/continent-gates';
import {GateLanding,opposingGate,ARRIVAL_CLEARANCE,FERRY_FADE} from '@/systems/scenes/gate-landing';
import {SceneManager} from '@/systems/scenes/scene-manager';
import type {CityScene} from '@/systems/city/city-scene';
import type {WildScene} from '@/systems/wilderness/wild-scene';
import {InteractionSystem} from '@/systems/interaction/interaction';
import {headless} from './support/headless';

describe('a journey to a contested grand gate',()=>{
 it('waits for the road, walks past a rock, a bank, water and live threats and can exhaust the approaches',()=>{
   const city=generateCity('probe',4321,1);
   const {physics}=headless();
   const gate=new GateLanding(city);
   const terrain={townAt:()=>null,heightAt:()=>3};
   let rock=new Vector3();
   const ready=vi.fn((x:number,z:number)=>{rock.set(x,3,z);return false});
   expect(gate.advance(terrain,physics,ready,()=>true)).toBeUndefined();
   expect(ready).toHaveBeenCalledTimes(1);
   physics.addBox('rock',rock.clone().addScalar(-1),rock.clone().addScalar(1),{});
   let checks=0;
   const quiet=vi.fn(()=>++checks>=2);
   const q=gate.advance(terrain,physics,()=>true,quiet);
   expect(q!.pos.distanceTo(rock)).toBeGreaterThan(3);
   expect(quiet).toHaveBeenCalledTimes(2);
   const wait=new GateLanding(city);
   let result;
   for(let tick=0;tick<150 && result===undefined;tick++)
     result=wait.advance({...terrain,heightAt:(x,z)=>x%4>2?WET-1:x+z},physics,()=>true,()=>true);
   expect(result).toBeNull();
 });

 it('diverts an actual crossing when ownership flips while the terrain is loading',()=>{
   const h=headless(),{ctx,physics}=h;
   const w=createWilderness(84231,[],11,4_000_000);
   Object.assign(ctx.state,{seed:w.seed});
   const gate=continentGatesOf(w).find(e=>e.continent==='洄禾')!;
   const {id,entrance}=gate;
   const layout=townLayout(entrance,w);
   cityStates(ctx.state,id,layout);
   const city=ctx.state.cities.get(id)!;
   city.peaceful=true;
   city.completed=false;
   const interactions=new InteractionSystem(ctx);
   Object.assign(ctx,{wilderness:w,renderer:{scene:new Scene()},interactions,
     cities:{entranceOf:(id:string)=>id===gate.id?entrance:undefined,byId:()=>layout,
       prefetch(){},layout:()=>layout,isPending:()=>false,ready:()=>true}});
   expect(opposingGate(ctx.state,id)).toBe(false);
   ctx.state.infectedAt={scene:{kind:'wild'},x:0,y:0,z:0};
   expect(opposingGate(ctx.state,id)).toBe(true);
   ctx.state.infectedAt=null;
   let loaded=false;
   const prepare=vi.fn(()=>loaded);
   const wild={...ctx.scenes.active,clearArrival(){},prepareArrival:prepare,ensureAt(){},activate(){}} as unknown as WildScene;
   const manager=new SceneManager(ctx,wild,e=>({layout:{...layout,id:e.cityId},entrance:e,
     root:new Group(),ready:true,updateDetail:()=>true,finish(){},updateOutside(){},updateResidents(){},
     update(){},dispose(){},ref:{kind:'city',id:e.cityId}} as unknown as CityScene));
   Object.assign(ctx,{scenes:manager});
   try{
     const option=()=>manager.travelDestinations(undefined,true).find(row=>row.id===id)!;
     expect(option().outside).toBeUndefined();
     expect(manager.travelTo(id)).toBe(true);
     h.run(.65,dt=>manager.update(dt));
     expect(h.count('gate:arrived')).toBe(0);
     city.peaceful=false;
     expect(option().outside).toBe(true);
     loaded=true;
     h.run(2,dt=>manager.update(dt));
     const lamp=manager.ferry!;
     expect(lamp.city).toBe(id);
     expect(townDistance(entrance,lamp.pos.x,lamp.pos.z)).toBeGreaterThanOrEqual(ARRIVAL_CLEARANCE);
     expect(ctx.player.position.distanceTo(lamp.pos)).toBeLessThan(.2);
     expect(option().here).toBe(true);
     expect(h.count('gate:arrived')).toBe(1);
     expect(h.count('player:hurt')).toBe(0);
     expect(manager.active).toBe(wild);
     interactions.update(.1);
     expect(interactions.focused?.label()).toContain('换乘');
     interactions.focused!.activate();
     expect(h.count('travel:picker')).toBe(1);
     h.place(lamp.pos.x+FERRY_FADE+1,lamp.pos.y,lamp.pos.z);
     manager.update(.05);
     expect(manager.ferry).toBeUndefined();
     expect(interactions.focused).toBeNull();
   }finally{
     interactions.dispose();
     manager.dispose();
   }
 });
});
