import { Vector3, CatmullRomCurve3 } from 'three';
import { tau, sin, cos, blend, mix, sides } from './forms.mjs';

// Shoulder to tip. The lateral tails have their own pivots. Sharing the
// central chain pulled the two outside brushes sideways across the rump.
export function plumeRig(fox, joint) {
  const brushes = [];
  const add = (stem, side, path) => {
    const names = path.map((p, i) => joint(stem+i, i ? stem+(i-1) : 'Spine', p));
    brushes.push({ names, side, path });
  };
  add('Tail',0,[
    [0,1.198,-.854],[0,1.269,-1.167],[.018,1.425,-1.43],
    [.034,1.718,-1.597],[-.027,2.009,-1.697],
    [-.096,2.241,-1.904],[.108,2.525,-2.122]
  ]);
  if(fox) for(const s of sides) add(s<0?'SprayR':'SprayL',s,[
    [s*.064,1.191,-.83],[s*.231,1.226,-1.053],[s*.474,1.286,-1.307],
    [s*.731,1.471,-1.503],[s*.976,1.703,-1.623],
    [s*1.219,1.798,-1.792],[s*1.352,1.8,-2.017],
  ]);
  return brushes;
}

export function sway(brushes,rot,{run,move,wet,air,f,down,attack,crouch,jump,t,hit}) {
  const swing = run ? .62 : move ? .82 : 1;
  for(const {side:s,names} of brushes) {
    for(const [i,key] of names.entries()) {
      const v=i/(names.length-1), delay=t-.579*i-.47*s;
      const flex=.81+.51*v, tip = v*v;
      // A travelling wave grows toward the flexible tip. The two outer
      // plumes fan apart and rise when the fire spirit opens its petals.
      const lift = (run ? -.166 : wet || air ? -.123 : -.038) + .052*jump;
      const curl = (f?.088:-.084)*attack + .095*crouch - (s ? (i===0?.543:.116) : (i===0?(f?.867:.836):.134))*down;
      const flutter = (.068*cos(delay) + .027*sin(2*delay-1.2))*(1-.96*down);
      const steer=(s? .069 : f ? .107 : .131)*sin(delay-.38);
      const release= s*(-.063*attack+.023*crouch+.041*hit-.043*tip);
      rot[key] = [
        lift+curl+flex*swing*flutter+.024*tip,
        steer*swing*(1-.87*down)+release,
        (.052+.033*tip)*sin(delay+.75)*swing*(1-.95*down) + s*(.059*attack+.035*sin(delay-.687)*(1-.972*down)-.089*down),
      ];
    }
  }
}

const axes = (tangent, prev) => {
  const a = prev.clone().projectOnPlane(tangent).normalize();
  return [a,new Vector3().crossVectors(a,tangent)];
};

// Split the UV seam on the underside and weld its normals. Parameterising
// weights by the spine of a plume keeps every cross-section on one clock.
function feather(g, brush, paint, finish, rows, n, shape) {
  const {path,names} = brush;
  const spline = new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
  let pair, axis=new Vector3(1,0,0);
  const rings = Array.from({length:rows},(_,i)=>{
    const v = i/(rows-1);
    const [u,w,d,x,y,twist,cupping] = shape(v);
    const tangent = spline.getTangent(u);
    const [A,B] = axes(tangent,axis);
    axis = A;
    const center = spline.getPoint(u).addScaledVector(A,x).addScaledVector(B,y);
    const a = A.clone().multiplyScalar(cos(twist)).addScaledVector(B,-sin(twist));
    const b = B.clone().multiplyScalar(cos(twist)).addScaledVector(A,sin(twist));
    const t=u*(names.length-1), k=Math.min(names.length-2,Math.floor(t));
    const weights=blend(names[k],names[k+1],t-k);
    return {center,a,b,weights,w,d,cupping};
  });
  const start=g.p.length;
  g.surface(finish,()=>g.skin(paint,()=>pair,rows,n,(j,angle,i)=>{
    const {center,a,b,weights,w,d,cupping}=rings[j];
    pair=weights;
    const t=j/(rows-1), k=sin(angle);
    const ridge = 1+.037*sin(5*angle+.77*t)+.019*cos(9*angle+2*t);
    const width=k*w*ridge, depth=cos(angle)*d*ridge - cupping*w*k*k;
    return [...center.clone().addScaledVector(a,width).addScaledVector(b,depth).toArray(),1-t,i/n];
  },false,false));
  for(let j=0;j<rows;j++){
    const a=start+j*(n+1), b=a+n;
    g.normals[a].add(g.normals[b]);
    g.normals[b].copy(g.normals[a]);
  }
}

export function plumeCoats(g, brushes, fox, {bright,mid,glow}){
  for(const brush of brushes) {
    g.part(brush.side?'TwinPlumes':'BrushTail');
    const r=fox ? (brush.side?.186:.226) : .298;
    const radius = v => {
      const swell = Math.sin(Math.PI*v);
      return r*(.417*(1-v)+.707*swell+.248*swell*swell*v+.026*sin(3*tau*v)+.007);
    };
    feather(g,brush,bright, 'plumage',39,24,t=>{
      const w=radius(t);
      return [t,w,w*.91,0,0,.069*sin(t*tau),0];
    });
    // Separate forks with broad bases and lifted tips. On the back view
    // the light feathers frame the central mark instead of hiding it.
    const locks = fox ? [
      [-1.43,.102,.812,.635,mid],[1.41,.068,.906,.629,bright],
      [-.356,.18,.94,.584,bright],[.46,.216,.863,.542,glow],
      [-2.54,.147,.838,.669,bright],[2.465,.163,.773,.593,bright]
    ] : [
      [-1.44,.092,.813,.692,mid],[1.55,.144,.894,.733,bright],
      [-.533,.086,.983,.63,bright],[.493,.206,.853,.618,glow],
      [-2.536,.192,.887,.682,bright],[2.375,.136,.803,.642,mid],
      [-3.1,.05,.648,.606,mid]
    ];
    for(const [angle,start,end,width,color] of locks) {
      feather(g,brush,color,'vane',25,12,t=>{
        const v=mix(start,end,t);
        const a=angle+.326*sin(5.31*v-.39)+.079*brush.side;
        const tip=t**4;
        const w=r*width*(.162*(1-t)+.935*sin(t*Math.PI)**.763+.012);
        const span=radius(v)*(.527+.53*t)+r*(.244*t+.407*tip);
        return [v,w,w*(.58-.247*t),sin(a)*span,cos(a)*span,a,.203];
      });
    }
  }
}
