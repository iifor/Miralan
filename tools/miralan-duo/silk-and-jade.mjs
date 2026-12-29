import { Vector3, CatmullRomCurve3 } from 'three';
import { sin, cos, PI, mix, clamp } from './forms.mjs';
import { headPoint } from './faces.mjs';

// The stem passes through the wound hair. Only a short section between
// the petals and the base of the pin should be visible from either side.
export function hairpin(g, s) {
  const stem = (color, path, axis = [0, 1, 0]) =>
    g.sweep(color, 'Head', path.map(([x, ...rest]) => [s * x, ...rest]), axis, 10);
  stem('gold', [[0.427, 2.937, 0.25, 0.012], [0.562, 3.004, -0.081, 0.015],
    [0.669, 3.063, -0.367, 0.019]]);
  // The blossom faces the person following its owner along the path.
  const yaw = s * 2.628;
  g.flower('Head', s * 0.671, 3.064, -0.36, s < 0 ? 0.096 : 0.073, yaw, s < 0 ? 'sun' : 'coral');
  stem('jade', [[0.641, 3.04, -0.342, 0.017], [0.742, 3.024, -0.306, 0.048, 0.019],
    [0.786, 2.909, -0.315, 0.003]], [s, 0.47, 0.326]);
  stem('gold', [[0.71, 3.045, -0.345, 0.006], [0.753, 3.004, -0.327, 0.008],
    [0.78, 2.937, -0.321, 0.001]]);
  stem('mint', [[0.693, 3.05, -0.345, 0.012], [0.759, 3.071, -0.288, 0.034, 0.015],
    [0.813, 3.037, -0.232, 0.002]]);
}

// Local construction points before the head and body receive their final fit.
// The little gold ring is pierced through the foot of the stud. It stays put
// while the lower link, carved jade and its bead swing together.
export const hinge = headPoint(0.449, 2.318, 0.136, true);
export function earring(g, s) {
  const first = g.p.length;
  const head = 'Head';
  g.ball('gold', head, s * 0.438, 2.342, 0.135, 0.023, 0.027, 0.025, 0, 12, 7);
  g.surface('glaze', () => {
    g.ball('jade', head, s * 0.453, 2.344, 0.143, 0.016, 0.017, 0.019, 0, 12, 7);
  });
  const base = g.p.length;
  const radius = 0.018;
  const link = Array.from({length: 17}, (_, j) => {
    const a = PI * j / 8;
    return [s * (0.449 + 0.73 * radius * sin(a)), 2.303 + 0.021 * cos(a), 0.136 - 0.4 * radius * sin(a), 0.0062];
  });
  g.sweep('gold', head, link, [s * 0.4, 0, 0.92], 8, false);
  g.ball('sun', head, s * 0.449, 2.278, 0.136, 0.016, 0.02, 0.016, 0, 10, 6);
  g.ball('bronze', head, s * 0.449, 2.262, 0.136, 0.016, 0.007, 0.016, 0, 10, 5);
  const profile = [
    [2.16, 0.006], [2.167, 0.021], [2.18, 0.032], [2.199, 0.036], [2.221, 0.028],
    [2.249, 0.014], [2.26, 0.012], [2.266, 0.01],
  ];
  g.surface('glaze', () =>
    g.skin('jade', head, profile.length, 14, (j, a) => {
      const [y, w] = profile[j];
      return [s * 0.449 + w * 1.17 * sin(a), y, 0.136 + w * cos(a), (2.266 - y) / 0.106];
    }),
  );
  g.ball('sun', head, s * 0.449, 2.158, 0.136, 0.012, 0.014, 0.012, 0, 9, 5);
  // Exclude jewellery from the taper that shapes the chin.
  g.drops ??= new Set();
  for (let i = first; i < g.p.length; i++) {
    const p = g.p[i];
    p.x *= hinge[0] / headPoint(0.449, p.y, 0, true)[0];
    if (i >= base) g.drops.add(i);
  }
}

// Split only UVs at a repeat. Geometry on both sides lands on exactly
// the same angular grid and shares a normal when the garment is refitted.
export function loom(g, paint, rows, count, repeats, point, binding = 'Torso', reverse = false) {
  const steps = count / repeats;
  if (!Number.isInteger(steps)) throw Error('Loom repeats must divide the ring');
  const stride = steps + 1;
  const first = g.p.length;
  g.weaveSeams ??= [];
  for (let repeat = 0; repeat < repeats; repeat++) {
    const start = first + repeat * rows * stride;
    const next = repeat === repeats - 1 ? first : start + rows * stride;
    g.skin(paint, binding, rows, steps, (j, t, i) => {
      const a = 2 * PI * ((i + repeat * steps) % count) / count;
      return [...point(j, a).slice(0, 3), 1 - j / (rows - 1), i / steps];
    }, false, false, reverse);
    for (let j = 0; j < rows; j++) g.weaveSeams.push([start + j * stride + steps, next + j * stride]);
  }
}

// The ribbons peel away from the knot on the nape, then
// curl around its cap. Keep a stable, transported transverse frame even
// where the strip becomes vertical. Skin by length instead of X to allow
// turning tips, and sample the same surface UV on the back of each strip.
export function scarfTails(g) {
  g.tails = new Map();
  for (const high of [false, true]) {
    const points = high ? [
      [0.045, 1.866, -0.259, 0.042],
      [0.054, 1.892, -0.351, 0.051],
      [0.051, 1.901, -0.47, 0.068],
      [0.085, 1.824, -0.55, 0.069],
      [0.151, 1.704, -0.572, 0.082],
      [0.139, 1.565, -0.683, 0.078],
      [0.089, 1.454, -0.711, 0.072],
    ] : [
      [0.145, 1.925, -0.201, 0.042],
      [0.182, 1.977, -0.327, 0.046],
      [0.232, 1.99, -0.467, 0.075],
      [0.321, 1.902, -0.624, 0.092],
      [0.36, 1.688, -0.744, 0.093],
      [0.321, 1.491, -0.754, 0.09],
      [0.409, 1.307, -0.762, 0.08],
    ];
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    const rows = 37, columns = 24, first = g.p.length;
    const centers = curve.getSpacedPoints(rows - 1);
    const tangents = centers.map((_, i) => curve.getTangentAt(i / (rows - 1)));
    let span = new Vector3(1, 0, 0);
    const frames = centers.map((_, i) => {
      const t = i / (rows - 1), d = tangents[i];
      span = span.clone().addScaledVector(d, -span.dot(d)).normalize();
      const tilt = high ? -0.13 - 0.04 * sin(PI * t) + 0.88 * t ** 3 : -0.41 * t - 0.52 * sin(PI * t * 1.84);
      const edge = span.clone().applyAxisAngle(d, tilt);
      return [edge, new Vector3().crossVectors(edge, d)];
    });
    g.surface('ribbon', () =>
      g.skin(high ? 'gold' : 'saffron', 'Torso', rows, columns, (i, a) => {
        const t = i / (rows - 1), u = sin(a), q = t * (points.length - 1);
        const k = Math.min(points.length - 2, Math.floor(q));
        const w = mix(points[k][3], points[k + 1][3], q - k);
        const [edge, normal] = frames[i];
        const welt = 0.013 * u * u + 0.005 * cos(5 * u + 7 * t);
        const fork = Math.max(0, 1 - Math.abs(u) * 1.083) * 0.056 + 0.015 * u;
        const point = centers[i].clone()
          .addScaledVector(edge, u * w)
          .addScaledVector(normal, welt + cos(a) * (0.008 + 0.011 * (1 - t) ** 2))
          .addScaledVector(tangents[i], -fork * clamp((t - 0.83) / 0.17));
        return [...point.toArray(), t, 0.5 + 0.5 * u];
      }),
    );
    const role = high ? 'Streamer' : 'Silk';
    for (let i = first; i < g.p.length; i++) g.tails.set(i, [role, (g.uv[2 * i + 1] - 0.07) * 3.7]);
  }
}

// Cut the baldric along the ribs. Each section follows the chest normal
// around the side of the belt. The folded edges and face share positions,
// so even the exposed return at the waist has no open ends or loose cord.
export function baldric(g, trunk) {
  const path = new CatmullRomCurve3([
    [-.267,1.883,.086],[-.225,1.799,.184],[-.167,1.708,.246],
    [-.105,1.635,.268],[.013,1.505,.273],[.134,1.389,.25],
    [.223,1.303,.19],[.251,1.279,.151],[.26,1.248,.109],[.249,1.216,.087]
  ].map(p=>new Vector3(...p)));
  const rows=49;
  const axes=Array.from({length:rows},(_,j)=>{
    const v=j/(rows-1), pt=path.getPointAt(v), dir=path.getTangentAt(v);
    const n=new Vector3(pt.x*1.12,.049,pt.z*3.73)
      .projectOnPlane(dir).normalize();
    const w=new Vector3().crossVectors(n,dir).normalize();
    return {v,pt,n,w};
  });
  const at=(j,u,off)=>{
    const {pt,w,n,v}=axes[j];
    const width=.068-.009*v;
    return pt.clone().addScaledVector(w,width*u).addScaledVector(n,off-.0047*u*u);
  };
  const power=(n,p)=>Math.pow(Math.abs(n),p)*Math.sign(n);
  g.surface('baldric',()=>g.skin('russet',trunk,rows,36,(j,a)=>{
    const s=power(sin(a),.85), h=-power(cos(a),.56);
    const welt=.0038*Math.exp(-(((Math.abs(s)-.885)/.079)**2));
    const depth = .002+h*(.026+welt);
    return [...at(j,s,depth).toArray(),axes[j].v,.5+.49*s];
  }));
  // The rear flange is inset into the leather. The small rivets flank
  // the permanent jade fitting, along the median of the strap.
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      const j=25+s*(4+i*2);
      const p=at(j,0,.029);
      const r=i?.008:.013;
      g.ball(i?'bronze':'gold',trunk,...p.toArray(),r,r,.008,0,10,5);
    }
  }
  g.gem(trunk,.012,1.506,.304,.062,'mint');
}

export function crestTie(g){
  const at=(a,y,r)=>[
    -.122+r*sin(a)*cos(.21)-y*sin(.21),
    3.221+r*sin(a)*sin(.21)+y*cos(.21),
    -.16+r*cos(a)
  ];
  const cord=(pigment,y,h,r,wave=0)=>{
    g.skin(pigment,'Head',7,64,(j,a)=>{
      const b=PI*(j/6-.5);
      return [...at(a,y+h*sin(b)+wave*cos(a*3-.54),r+h*cos(b)),j/6,.5+.478*sin(4*a)];
    },false);
  };
  for(const s of [-1,1]){
    cord('russet',s*.046,.017,.129);
    cord('sun',s*.043,.009,.154,.0039);
  }
  cord('saffron',-.018,.018,.152,.008);
  cord('saffron',.014,.022,.151,.008);
  cord('gold',-.001,.005,.172,.008);
  for(const a of [.52,2.38,-2.92,-.94]) {
    const [x,y,z]=at(a,.002,.168);
    g.gem('Head',x,y,z,.038,'jade','gold',a);
  }
}
