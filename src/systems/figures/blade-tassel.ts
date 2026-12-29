import * as T from 'three';
const down = new T.Vector3(0,-1,0);

// A short pendulum on the pommel. Acceleration comes from the moving
// attachment in world space. The knot stays seated in the pommel ring.
export class BladeTassel {
  private readonly normal = new T.Vector3();
  private readonly guard = new T.Vector3();
  private readonly length:number;
  private readonly anchor = new T.Vector3();
  private readonly point = new T.Vector3();
  private readonly velocity = new T.Vector3();
  private readonly force = new T.Vector3();
  private readonly swing = new T.Vector3();
  private readonly dir = down.clone();
  private readonly local = new T.Matrix4();
  private time = -1;
  private readonly silk: T.Mesh;
  constructor(private readonly grip: T.Mesh, geo: T.BufferGeometry, private readonly hips?: T.Object3D) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    this.length = -geo.boundingBox!.min.y;
    this.silk = new T.Mesh(geo,grip.material);
    this.silk.name='Blade_Tassel';
    this.silk.position.y=-.144;
    grip.add(this.silk);
  }

  // The scabbard-side panels stay close to the pelvis; the wrist guard
  // follows the forearm. Keep the silk on the free side of the tangent
  // plane of each proxy, sliding along it when a swing runs out of room.
  private clear(center:T.Vector3,radius:number,length:number) {
    const n=this.normal.subVectors(this.anchor,center);
    const distance=n.length();
    if (distance>radius+length || distance<1e-6) return;
    n.multiplyScalar(1/distance);
    const dot=this.dir.dot(n);
    const limit=T.MathUtils.clamp((radius-distance)/length,-1,.66);
    if(dot>=limit)return;
    this.dir.addScaledVector(n,-dot);
    if(this.dir.lengthSq()<1e-7) this.dir.crossVectors(n,Math.abs(n.y)<.9?down:this.guard.set(1,0,0));
    this.dir.setLength(Math.sqrt(1-limit*limit)).addScaledVector(n,limit);
    this.swing.addScaledVector(n,-Math.min(0,this.swing.dot(n)));
  }

  pose(t:number) {
    const dt=t-this.time;
    this.silk.getWorldPosition(this.point);
    if (this.time<0 || dt<0 || dt>.125 || this.point.distanceToSquared(this.anchor)>.164) {
      this.dir.copy(down);
      this.velocity.set(0,0,0);
      this.swing.set(0,0,0);
    } else if(dt>1e-5) {
      const v=this.point.sub(this.anchor).multiplyScalar(1/dt);
      const acc=this.force.copy(this.velocity).sub(v).multiplyScalar(1/dt).clampLength(0,19);
      this.velocity.copy(v);
      acc.addScaledVector(down,11);
      const n=Math.ceil(dt*100), h=dt/n;
      for(let i=0;i<n;i++){
        this.swing.addScaledVector(acc,9*h);
        this.swing.addScaledVector(this.dir,-this.swing.dot(this.dir)).multiplyScalar(Math.exp(-7*h));
        this.dir.addScaledVector(this.swing,h).normalize();
      }
      this.point.multiplyScalar(dt).add(this.anchor);
    }
    this.time=t;
    this.anchor.copy(this.point);
    const scale=this.normal.setFromMatrixColumn(this.grip.matrixWorld,0).length();
    const length=this.length*scale;
    const wrist=this.grip.parent;
    if(this.hips){
      const hip=this.hips.getWorldPosition(this.guard);
      const h=this.anchor.y-hip.y;
      hip.y+=T.MathUtils.clamp(h,-.218*scale,.181*scale);
      this.clear(hip,.274*scale,length);
    }
    if(wrist?.parent) {
      const at=wrist.getWorldPosition(this.guard);
      const forearm=wrist.parent.getWorldPosition(this.point).sub(at);
      const along=T.MathUtils.clamp(this.normal.subVectors(this.anchor,at).dot(forearm)/Math.max(1e-8,forearm.lengthSq()),0,1);
      this.clear(at.addScaledVector(forearm,along),.083*scale,length);
    }
    const d=this.force.copy(this.dir).transformDirection(this.local.copy(this.grip.matrixWorld).invert());
    // The silk can fall to the side of the fist but cannot turn through it.
    if(d.y>.49) {
      d.y=0;
      if(d.lengthSq()<1e-5)d.x=1;
      d.setLength(.872);
      d.y=.49;
      this.dir.copy(d).transformDirection(this.grip.matrixWorld);
    }
    this.silk.quaternion.setFromUnitVectors(down,d.normalize());
  }
}
