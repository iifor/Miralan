import * as T from 'three';
import { color, type ColorKey, PALETTE } from '@/content/palette';
import type { HeroClass } from '@/content/player-model-roster';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';

type Knot = [x: number, y: number, width: number];
const identity = new T.Matrix4();
const enamel: Partial<Record<ColorKey, number>> = {
  charcoal: 0x372334, yellow: 0xf6b64c, orange: 0xbe5524, red: 0xa02a45,
  pink: 0xf47789, purple: 0x6e4180, blue: 0x383363, water: 0x54ccb6,
  sky: 0x91ebdf, teal: 0x0c726f, forest: 0x123643, sprout: 0x51c398,
};
const studio = PALETTE.map(({key, rgb: [r, g, b]}) => enamel[key]
  ? new T.Color(enamel[key]) : new T.Color().setRGB(r, g, b, T.SRGBColorSpace));

const finish = { cord: 1, blade: 2, quill: 3, brass: 4, stone: 5, lacquer: 6 } as const;

// Each ornament is one indexed mesh. Rails carry a cross-section coordinate
// and finish so both faces of a blade can keep a hairline of inlaid gold.
class Ornament extends GeometryBuilder {
  private rails: number[] = [];
  private add(shape: T.BufferGeometry, tint: ColorKey, kind: number) {
    this.meshSmooth(shape, identity, color(tint), ALWAYS_COLOR);
    while(this.rails.length < this.vertexCount*2) this.rails.push(0,kind);
    shape.dispose();
  }

  mount(x: number, y: number, w: number, h: number, tint: ColorKey, z=0, d=w*.58) {
    this.add(new T.OctahedronGeometry().scale(w,h,d).translate(x,y,z), tint,
      tint==='yellow' || tint==='orange' ? finish.brass : finish.stone);
  }

  // Sink the girdle into a raised setting. The flattened stones still
  // show a crown from the side without a gap behind the gold.
  jewel(x:number,y:number,w:number,h:number,d:number,tint:ColorKey) {
    this.mount(x,y,w,h,'orange',0,d);
    for (const side of [1,-1]) {
      this.mount(x,y,w*.961,h*.904,'yellow',side*d*.404,d*.773);
      this.mount(x,y,w*.678,h*.717,'forest',side*d*.786,d*.524);
      this.mount(x,y,w*.592,h*.63,tint,side*d*.912,d*.756);
      this.mount(x-w*.121,y+h*.209,w*.097,h*.154,'cream',side*d*1.29,d*.139);
    }
  }

  band(y: number, r: number, h: number, tint: ColorKey) {
    const kind = tint==='charcoal' ? finish.cord : tint==='purple' ? finish.lacquer : finish.brass;
    const open = kind !== finish.brass;
    this.add(new T.CylinderGeometry(r, r, h, open?10:8, 1, open).translate(0,y,0), tint,kind);
  }

  halo(y: number, r: number, x=0, depth=.008, segments=34) {
    this.add(new T.TorusGeometry(r, depth, 5, segments).translate(x,y,0), 'yellow', finish.brass);
  }

  plume(knots: Knot[], light: ColorKey, shade: ColorKey, edge: ColorKey, depth: number, steps=1, roll=0) {
    const paints = [edge, light, shade, edge];
    const arc = new T.CatmullRomCurve3(knots.map(k => new T.Vector3(...k)));
    const rows = arc.getPoints((knots.length-1)*steps);
    const across = [-1,-.756,0,.756,1];
    const axis = new T.Vector3(0,1,0);
    for (const side of [1, -1]) {
      const sections = rows.map(({x,y,z:w}) => across.map(s =>
        new T.Vector3(x+side*w*s, y, side*Math.min(w,depth)*(1 - Math.abs(s)**2)).applyAxisAngle(axis,roll)));
      // Keep the crease across the blade but share normals along each
      // strip. A highlight now slides along the recurve without stepping.
      const normals = sections.map((ring,i)=>ring.slice(0,-1).map((point,j)=>{
        const before = sections[Math.max(0,i-1)]!, after=sections[Math.min(sections.length-1,i+1)]!;
        const tangent = after[j]!.clone().add(after[j+1]!).sub(before[j]!).sub(before[j+1]!);
        return ring[j+1]!.clone().sub(point).cross(tangent).normalize();
      }));
      for (let i = 1; i < sections.length; i++) {
        const low = sections[i - 1]!, high = sections[i]!;
        for (let j = 0; j < 4; j++) {
          const a = low[j]!, b = low[j + 1]!, c = high[j + 1]!, d = high[j]!;
          const n = normals[i-1]![j]!, m=normals[i]![j]!;
          this.quadSmooth(a,b,c,d,[n,n,m,m],color(paints[j]!),ALWAYS_COLOR);
          const metal = j===0 || j===3;
          const kind = metal ? finish.brass : edge==='snow' ? finish.blade : finish.quill;
          for(const k of [j,j+1,j+1,j]) this.rails.push(across[k]!,kind);
        }
      }
    }
  }

  dressed(): T.BufferGeometry {
    const geo = this.build();
    geo.setAttribute('aPane',new T.Float32BufferAttribute(this.rails,2));
    return forStudio(geo);
  }
}

function crescent(g: Ornament, twin: boolean) {
  if (twin) {
    g.plume([[0,.08,.019], [0,.15,.048], [.009,.24,.039], [.031,.32,.034], [.057,.39,.025],
      [.098,.455,.001]], 'purple','blue','snow',.012,3);
  } else {
    g.plume([[0,.09,.033],[0,.193,.049],[0,.25,.041],[0,.37,.033],[0,.722,.031],
      [0,.839,.022],[0,.947,.001]], 'water','teal','snow',.013,2);
  }
  for (const s of [-1,1]) {
    const w = twin ? .098 : .149;
    g.plume([[0,.069,.013],[s*w*.262,.091,w*.413],[s*w*.677,.121,w*.242],
      [s*w*.846,.16,w*.115],[s*w,.203,.001]],'yellow','orange','cream',.024,3);
    g.plume([[s*w*.132,.107,.006],[s*w*.431,.131,w*.129],[s*w*.579,.182,w*.066],
      [s*w*.543,.215,.001]], twin?'red':'teal',twin?'purple':'forest','yellow',.019,2);
    g.mount(.744*w*s,.13,.009,.014,'yellow');
  }
  g.jewel(0,.124,.051,.072,.023,twin?'pink':'teal');
  g.mount(0,.196,.015,.037,'yellow');
  g.jewel(0,-.099,.025,.032,.013,twin?'pink':'teal');
  if (twin) {
    // Cap the close-fighting pair in folded bronze. A long cord here
    // catches on the panels each time the off hand turns inside the hip.
    for(const s of [-1,1]) {
      g.plume([[0,-.143,.001],[.013*s,-.116,.013],[.018*s,-.091,.006],[0,-.078,.002]],
        'red','purple','yellow',.008,2);
    }
  } else g.halo(-.133,.015,0,.0038,12);
}

export function tasselGeometry(): T.BufferGeometry {
  const g = new Ornament();
  const l = .118;
  g.mount(0,-.008,.012,.014,'red');
  g.band(-.018,.012,.008,'yellow');
  for(let j=0;j<3;j++) {
    const t=j*Math.PI*2/3;
    g.plume([[.022,-l*(1-.112*j),.001],
      [.014,-l*.665,.01],[.009,-.034,.008],[0,-.014,.005]],
      j===2?'red':'pink','red','red',.006,2,t);
  }
  return g.dressed();
}

function phoenix(g: Ornament) {
  for (const s of [-1,1]) {
    const mirror = (knots: Knot[]): Knot[] => s > 0 ? knots : knots.slice().reverse().map(([x,y,w])=>[x,-y,w]);
    g.plume(mirror([[0,.061,.018],[.021,.16,.037],[.021,.277,.04],
      [-.034,.413,.031],[-.127,.533,.022],[-.17,.61,.013],[-.141,.685,.001]]),
      'teal','forest','yellow',.019,3);
    for(let i=0;i<3;i++){
      const x=.023-i*.017,y=.146+i*.064;
      g.plume(mirror([[x,y,.01],[x+.049,y+.065,.029],[x+.066,y+.132,.014],
        [x+.05,y+.203,.001]]),i===1?'water':'sprout','teal','cream',.012,2);
    }
    g.plume(mirror([[-.069,.432,.009],[-.094,.486,.024],[-.105,.561,.011],[-.093,.611,.001]]),
      'yellow','orange','cream',.009,2);
    g.jewel(.032,.169*s,.042,.072,.023,'teal');
    g.jewel(-.17,.61*s,.022,.033,.012,'red');
    g.mount(-.068,.464*s,.018,.026,'yellow');
  }
}

function lotus(g: Ornament) {
  // The long shaft terminates on each side of the narrow grip.
  g.band(.356,.016,.57,'purple');
  g.band(-.31,.016,.478,'purple');
  for(const y of [-.515,-.463,.515,.57]) g.band(y,.021,.018,'yellow');
  g.jewel(0,-.55,.032,.063,.017,'pink');
  g.halo(.813,.142);
  g.jewel(0,.813,.067,.108,.035,'pink');
  for(const s of [-1,1]) {
    g.plume([[0,.55,.009],[s*.035,.653,.046],[s*.097,.721,.038],
      [s*.13,.829,.001]],'pink','purple','yellow',.023,3);
    g.plume([[0,.618,.007],[s*.09,.674,.048],[s*.158,.714,.028],
      [s*.204,.805,.001]],'yellow','orange','cream',.017,3);
    g.plume([[s*.098,.842,.001],[s*.104,.893,.016],[s*.049,.928,.013],[0,.955,.002]],
      'red','purple','yellow',.009,1);
    g.plume([[s*.085,.23+s*.055,.001],[s*.055,.4,.021],
      [s*.064,.508,.022],[0,.61,.008]],'red','pink','yellow',.005,2);
    g.jewel(s*.135,.858,.022,.044,.013,'pink');
  }
  g.jewel(0,.953,.033,.069,.021,'teal');
  g.mount(0,.591,.032,.044,'yellow');
}

// G-buffer passes need the same palette data as the ornament. A LineBasicMaterial
// would appear only in the studio, and would be a single pixel at every scale.
export function chordGeometry(): T.BufferGeometry {
  const g = new GeometryBuilder();
  const strand = new T.CylinderGeometry(0.0056, 0.0066, 1, 6, 1, true).translate(0, 0.5, 0);
  g.meshSmooth(strand, identity, color('cream'), ALWAYS_COLOR);
  strand.dispose();
  return forStudio(g.build());
}

export function heroGeometry(id: HeroClass): T.BufferGeometry {
  const g = new Ornament();
  g.band(0, 0.0115, 0.16, 'charcoal');
  for (const s of [-1,1]) {
    g.band(s*.074,.021,.018,'yellow');
    g.band(s*.084,.018,.008,'orange');
  }
  if (id === 'mage') lotus(g);
  else if (id === 'archer') phoenix(g);
  else crescent(g, id === 'assassin');

  return g.dressed();
}

// One indexed mesh in both renderers. The studio reads linear vertex colours.
function forStudio(geometry: T.BufferGeometry): T.BufferGeometry {
  const palette = geometry.getAttribute('aColor');
  const rgb = new Float32Array(3 * palette.count);
  for (let i = 0; i < palette.count; i++) studio[palette.getX(i)]!.toArray(rgb, i * 3);
  geometry.setAttribute('color', new T.BufferAttribute(rgb, 3));
  return geometry;
}
