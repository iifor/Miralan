import * as THREE from 'three';
import { color, PALETTE } from '@/content/palette';

export type Point = [number, number, number];
export type Sample = [number, number, number, number?, number?, number?, number?, number?];
export const TAU = Math.PI * 2;

export const silk = 0, leather = 1, skin = 2, hair = 3, gold = 4, iris = 5, line = 6, porcelain = 7;
const swatches = PALETTE.map(p=>p.rgb.reduce((n,c)=>n*256+Math.round(c*255),0));
export const rgb = (id:number)=>swatches[id]!;
export function mix(a:number, b:number, t:number) {
  const m = Math.max(0, Math.min(1,t));
  const channel=(n:number)=>Math.round((1-m)*((a>>n)&255)+m*((b>>n)&255));
  return (channel(16)<<16)|(channel(8)<<8)|channel(0);
}

// Contours are built in the source's bind space. One indexed skin shares
// the existing palette of bones, even for a character with many accessories.
export class Sculpt {
  private readonly points:number[]=[];
  private readonly tint:number[]=[];
  private readonly surfaces:number[]=[];
  private readonly pigment:number[]=[];
  private readonly joints:number[]=[];
  private readonly weights:number[]=[];
  private readonly pulls:number[]=[];
  private readonly texels:number[]=[];
  private readonly triangles:number[]=[];
  private readonly o = new THREE.Vector3();
  private size:Point=[1,1,1];
  private joint=0;
  private other=0;
  private amount=0;
  constructor(readonly source:THREE.SkinnedMesh){}
  get count() {return this.surfaces.length;}
  index(name:string) { return this.source.skeleton.bones.findIndex(b=>b.name===name); }
  anchor(name:string):THREE.Vector3 {
    const i=this.index(name);
    return new THREE.Vector3().setFromMatrixPosition(this.source.skeleton.boneInverses[i]!.clone().invert());
  }
  frame(name:string, origin:THREE.Vector3, scale:number|Point=1){
    this.o.copy(origin);
    this.size=typeof scale==='number'?[scale,scale,scale]:scale;
    this.joint=this.index(name);
    if (this.joint<0) throw new Error('Missing detail joint '+name);
    this.other=this.amount=0;
  }
  blend(name:string, fraction:number) {
    this.other=this.index(name);
    this.amount=Math.round(255*fraction);
  }

  // u runs around a closed ring or along a crease, v along the other tangent.
  // UVs may differ from the grid coordinates. The last two channels give the
  // displacement of the point at full closure of the eye, before skinning.
  patch(nx:number,ny:number,shade:number,finish:number,sample:(u:number,v:number)=>Sample,wrap=false) {
    const start=this.count, cols=wrap?nx:nx+1;
    const [sx,sy,sz]=this.size;
    const id=finish===skin?color('skinWarm'):finish===gold?color('yellow'):finish===porcelain?color('cream'):color('charcoal');
    for(let y=0;y<=ny;y++) {
      for(let x=0;x<cols;x++) {
        const u=x/nx,v=y/ny;
        const [px,py,pz,c=shade,s=u,t=v,dy=0,dz=0]=sample(u,v);
        this.points.push(this.o.x+px*sx,this.o.y+py*sy,this.o.z+pz*sz);
        this.tint.push(c>>16,(c>>8)&255,c&255);
        this.pigment.push(id);
        this.surfaces.push(finish);
        this.texels.push(s,t);
        this.pulls.push(dy*sy,dz*sz);
        this.joints.push(this.joint,this.other,0,0);
        this.weights.push(255-this.amount,this.amount,0,0);
        if(y<ny&&x<nx){
          const a=start+y*cols+x,b=a+(x===cols-1?1-cols:1);
          this.triangles.push(a,b,a+cols,b,b+cols,a+cols);
        }
      }
    }
  }

  oval(p:Point,r:Point,c:number,f:number,sides=10,tilt=0){
    const co=Math.cos(tilt),si=Math.sin(tilt);
    this.patch(sides,Math.max(5,Math.ceil(sides*.56)),c,f,(u,v)=>{
      const h=(v-.5)*Math.PI,k=Math.cos(h),x=r[0]*Math.sin(u*TAU)*k,y=r[1]*Math.sin(h);
      return [p[0]+co*x-si*y,p[1]+si*x+co*y,p[2]+r[2]*Math.cos(u*TAU)*k];
    },true);
  }

  /** A tapered cord, lock of hair, or strip of piping through elliptical rings. */
  sweep(path:Point[], radii:number[], c:number, f:number, flat=1,sides=7,normal:Point=[0,0,1]) {
    const rise=new THREE.Vector3(), across=new THREE.Vector3(), out=new THREE.Vector3(...normal);
    const diff=new THREE.Vector3();
    this.patch(sides,path.length-1,c,f,(u,v)=>{
      const i=Math.round(v*(path.length-1));
      if(!u){
        rise.fromArray(path[Math.min(path.length-1,i+1)]!).sub(diff.fromArray(path[Math.max(0,i-1)]!)).normalize();
        across.crossVectors(rise,out);
        if(across.lengthSq()<.00001) across.crossVectors(rise,Math.abs(rise.x)<.9?out.set(1,0,0):out.set(0,1,0));
        across.normalize();
        out.crossVectors(across,rise);
      }
      const a=path[i]!,r=radii[i]!,x=r*Math.sin(u*TAU),z=r*flat*Math.cos(u*TAU);
      return [a[0]+x*across.x+z*out.x,a[1]+x*across.y+z*out.y,a[2]+x*across.z+z*out.z];
    },true);
  }

  build() {
    const g=new THREE.BufferGeometry();
    const pigment=new THREE.Uint8BufferAttribute(this.pigment,1);
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.points,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.texels,2));
    g.setAttribute('aSculptColor',new THREE.Uint8BufferAttribute(this.tint,3,true));
    g.setAttribute('aCharacterMaterial',new THREE.Uint8BufferAttribute(this.surfaces,1));
    g.setAttribute('aPane',new THREE.Float32BufferAttribute(this.pulls,2));
    g.setAttribute('aSurface',new THREE.Int8BufferAttribute(new Int8Array(this.count).fill(-2),1));
    g.setAttribute('aColor',pigment);
    g.setAttribute('_inkcolor',pigment);
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.joints,4));
    g.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(this.weights,4,true));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}
