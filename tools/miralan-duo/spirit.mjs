// Sculpt the features in the same local frame as the cheeks. The eye opening
// and liner follow the curve of the skull all the way into the outer corner.
import { clamp, cos, sin, mix, sides } from './forms.mjs';

const head = 'Head';
const sq = x => x * x;
const bell = x => Math.exp(-sq(x));

function section(rows, t) {
  const i = Math.min(rows.length - 2, Math.floor(t)), f = t - i;
  return rows[i].map((v, k) => {
    const next = rows[i + 1][k];
    const left = rows[Math.max(0, i - 1)][k];
    const right = rows[Math.min(rows.length - 1, i + 2)][k];
    return mix(v, next, f * f * (3 - 2 * f)) +
      f * (1 - f) * ((1 - f) * (next - left) - f * (right - v)) * 0.5;
  });
}

function refine(rows) {
  return Array.from({length:(rows.length-1)*3+1}, (_,i)=>section(rows, i/3));
}

function skull(g, fox, coat) {
  const rows = refine([
    [1.305, 0.106, 0.19, 1.019],
    [1.376, fox ? 0.236 : 0.331, 0.377, 0.98],
    [1.501, fox ? 0.395 : 0.491, 0.447, 0.941],
    [1.703, fox ? 0.509 : 0.546, 0.498, 0.906],
    [1.877, fox ? 0.476 : 0.515, 0.46, 0.868],
    [2.032, 0.391, 0.375, 0.852],
    [2.128, 0.254, 0.265, 0.857],
    [2.165, 0.126, 0.142, 0.866],
    [2.177, 0.018, 0.026, 0.868],
  ]);
  g.surface('cowl', ()=>g.rings(coat, head, rows, 48, ([x,y,z], a) =>
    [x,y,z, (2.24-y)/1.01, .5+.48*sin(a)]));
  return (x,y) => {
    let i = 1;
    while (i < rows.length-1 && rows[i][0] < y) i++;
    const a = rows[i-1], b = rows[i];
    const t = clamp((y-a[0])/(b[0]-a[0]));
    const at = k=>mix(a[k],b[k],t);
    return at(3) + at(2)*Math.sqrt(Math.max(.002, 1-sq(x/at(1))));
  };
}

function nose(g, f, z) {
  // Two lateral wings and a central septum. Recess the nostrils in the
  // polished leather instead of floating a black bead off the bridge.
  const w = f ? 0.085 : 0.122;
  const height = f ? .054 : .062;
  g.surface('rhinarium', () =>
    g.skin('soot', head, 17, 36, (i,a) => {
      const b = (i/16-.5) * 3.08, x=sin(a)*cos(b), y=sin(b);
      const crease = bell((Math.abs(x)-.538)/.215)*bell((y-.052)/.387)*clamp(cos(a)*3);
      return [w*x*(1+.33*y), 1.564+height*y, z-.028+.085*cos(b)*cos(a)-.018*crease,
        .5-.476*y,.5+.475*x];
    }));
}

function snout(g, f, dark, mid) {
  const tip = f ? 1.676 : 1.708;
  const curve = refine([
    [f?1.349:1.302, .068, tip-.187],
    [f?1.365:1.32, .137, tip-.113],
    [f?1.379:1.351, .224, tip-.081],
    [f?1.414:1.398, .311, tip-.049],
    [1.446, .369, tip-.027],
    [1.489, .418, tip-.004],
    [1.531, .411, tip-.015],
    [1.573, .349, tip-.057],
    [1.622, .258, tip-.148],
    [1.67, .153, 1.422],
    [1.759, .065, 1.372],
  ]);
  g.surface('muzzle', () => g.skin(dark,head,curve.length,76,(j,a)=>{
    const [y,w,front] = curve[j], u = sin(a), d = cos(a);
    const x = u * w * (f ? .844 : 1.029);
    const cheek = bell((y-1.474)/.074) * bell((Math.abs(x)-.12)/.087);
    const z = 1.064 + (d>0?front-1.064:.135)*d - (f?.082:.023)*sq(u)
      + .033*cheek*clamp(d*3) - (f?.106:.037)*bell((y-1.54)/.121)*Math.abs(u);
    const h = y + (f?.105:.061)*sq(u) - .009*bell(x/.046)*bell((y-1.462)/.039);
    return [x,h,z,(1.757-h)/.452, .5+x/.94];
  }));
  nose(g, f, tip);
  if (!f) for (const s of sides) {
    // Paired lifted lines of a guardian's whiskers, turning back to the mane.
    for(let i=0;i<2;i++) {
      const d=i*.025;
      g.surface('plume', () => g.sweep(i ? mid : 'foam',head,[
        [.142*s,1.49+d,1.637,.003],
        [.207*s,1.5+d,1.632,.011,.009],
        [.268*s,1.526+d,1.588,.015,.011],
        [.335*s,1.543+d,1.527,.016,.012],
        [.397*s,1.539+d,1.463,.013,.009],
        [.486*s,1.534+d,1.369,.009,.007],
        [.543*s,1.566+d,1.308,.006,.005],
        [.566*s,1.616+d,1.27,.001],
      ], [0,1,0],12));
    }
  }
}

function gaze(g, f, s, skin, glow, bright, brows) {
  const x0 = f ? .217 : .238, width = f ? .142 : .151;
  const slope = f ? .041 : .03;
  const height = f ? .096 : .09;
  const mid = f ? 1.739 : 1.733;
  const contour = (t, side) => {
    const w = Math.sqrt(Math.max(.0001, 1-t*t));
    const arch = (side > 0 ? 1.02 : .855) * w * (1-.152*t);
    return mid + slope*t + height*arch*side;
  };
  const front = (x,y) => Math.max(skin(x,y),skin(x,1.711)-.001);
  const lens = (paint, size, depth, iris) => {
    const n = 36, steps=14;
    g.surface(iris ? 'spiritEye' : 'liner', () =>
      g.skin(paint,'Eyes',steps+1,n,(j,a,i)=>{
        const k = sin((i/n-.5)*3.05);
        const t = k*s;
        const x = s*(x0+t*width*size);
        const l = j/steps*2-1;
        const y = mid + (contour(t,l)-mid)*size;
        const wet = (1-k*k)*(1-l*l);
        const z = front(x,y)+depth+.046*wet;
        return [x,y,z,.5-.39*(y-mid)/height,.5+.476*k];
      },false,false));
  };
  // A near-black waterline remains visible behind the blinking lens.
  const arc = (paint, bone, from, to, fn) => {
    const path = [];
    for(let i=0;i<=10;i++){
      const t=mix(from,to,i/10);
      const x = s*(x0+t*width);
      const [y,r,d] = fn(t,i/10);
      const brow=bone===head && y>1.79;
      path.push([x,y,(brow?skin(x,y):front(x,y))+d,r,r*(brow?1.12:.73)]);
    }
    g.sweep(paint,bone,path,[0,1,0],10);
  };
  arc('soot',head,-1.058,1.097,(t,u)=>[1.699+.017*t*t+.017*t,.001+.014*sin(Math.PI*u)**.48,.009]);
  lens('soot',1.125,.011,false);
  lens(glow,1,.022,true);
  arc('soot','Eyes',-1.02,f?1.367:1.267,(t,u)=>{
    const r = .001+.021*sin(Math.PI*u)**.67*(.61+.882*u);
    const y = t<.61 ? contour(t,1) + .004 :
      contour(.61,1)+.004-(t-.61)*.02+(f?.134:.079)*sq(t-.61);
    return [y,r,.019-.009*u];
  });
  const first = g.p.length;
  arc(bright,head,-.861,1.04,(t,u)=>[
    (f?1.895:1.898)+.058*t+.024*sin(Math.PI*u),
    .002+(f?.025:.038)*sin(Math.PI*u)**.77,.004]);
  for(let i=first;i<g.p.length;i++) brows.set(i,'brow');
}

export function spiritFace(g, f, colors, brows) {
  const {coat,dark,mid,bright,glow}=colors;
  const skin = skull(g,f,coat);
  snout(g,f,dark,mid);
  for (const s of sides) gaze(g,f,s,skin,glow,bright,brows);
  return skin;
}

/** Loose cheek locks grow out from the mask. The upper locks sweep back,
 * while the throat fibres point down toward the breast plaque. */
export function mantle(g,f,{coat,dark,mid,bright,glow,white}) {
  for(const s of sides) {
    const plume=(c,path,axis=[0,1,0],n=13,finish='plume')=>
      g.surface(finish,()=>g.sweep(c,head,path.map(([x,...a])=>[x*s,...a]),axis,n));
    if(f) {
      plume(bright,[
        [.284,1.636,1.091,.097,.135],
        [.457,1.681,1.016,.14,.138],
        [.559,1.713,.879,.123,.11],
        [.649,1.772,.778,.066,.063],
        [.707,1.862,.697,.004],
      ],[0,1,0],15,'quill');
      plume(bright,[
        [.272,1.564,1.142,.089,.131],
        [.432,1.529,1.092,.135,.124],
        [.563,1.529,.958,.113,.127],
        [.713,1.566,.806,.047,.061],
        [.773,1.614,.739,.002],
      ],[0,1,0],15,'quill');
      plume(dark,[
        [.227,1.454,1.051,.12,.15],
        [.412,1.418,1.054,.121,.105],
        [.511,1.387,.969,.083,.108],
        [.638,1.269,.889,.004],
      ],[0,1,0],15,'quill');
      plume(glow,[
        [.106,1.469,1.403,.027,.026],
        [.211,1.46,1.318,.072,.094],
        [.318,1.483,1.26,.084,.102],
        [.426,1.523,1.186,.072,.094],
        [.498,1.572,1.136,.052,.062],
        [.539,1.621,1.081,.037,.049],
        [.577,1.69,1.038,.002],
      ],[0,1,0],16,'down');
      plume(mid,[
        [.21,1.46,1.177,.061,.092],
        [.342,1.455,1.184,.073,.089],
        [.465,1.43,1.129,.054,.068],
        [.554,1.363,1.064,.003],
      ],[0,1,0],12,'quill');
      // A petal point at each temple echoes the pin, clear of the eyelid.
      for(let j=0;j<2;j++){
        const x=.246+j*.051, y=1.976+j*.016;
        g.ball(j?glow:bright,head,s*x,y,1.207-j*.048,.018-j*.007,.035-j*.013,.015,-s*.69,9,4,s*.41);
      }
    } else {
      for (let j=0;j<3;j++) {
        const y=1.717-j*.143, d=.023*j, tip=[.706,.772,.731][j];
        plume(j===1?bright:mid,[
          [.25,y,1.033,.126,.142],
          [.416,y-.026,1.043,.133,.169],
          [.558,y-.055,1.008,.136,.149],
          [tip-.109,y-.033,.907,.119,.119],
          [tip-.036,y+.04,.801+d,.076,.073],
          [tip-.011,y+.127,.741+2*d,.045,.04],
          [tip-.055+.018*j,y+.229-j*.009,.704+2*d,.003],
        ],[0,1,0],18,'quill');
      }
      plume(mid,[
        [.213,1.434,1.049,.117,.092],
        [.341,1.363,1.091,.106,.082],
        [.469,1.315,1.056,.082,.092],
        [.597,1.313,.941,.037,.041],
        [.693,1.364,.831,.001],
      ],[0,1,0],12,'quill');
      plume(bright,[
        [.312,1.615,1.325,.004],
        [.408,1.647,1.255,.029,.022],
        [.483,1.699,1.199,.026,.025],
        [.512,1.763,1.177,.002],
      ]);
      plume(glow,[
        [.309,1.629,1.333,.002],
        [.402,1.654,1.275,.012,.009],
        [.457,1.691,1.214,.002],
      ],[0,1,0],9);
    }
  }
}

export function crest(g,f,{coat,dark,mid,bright,glow}) {
  const blade=(c,rows,n=14)=>g.surface('plume',()=>g.sweep(c,head,rows,[1,0,0],n));
  // A streak in the mane follows each tuft, including its hooked tip.
  for (let i=-1;i<=1;i++) {
    const x=i*.121, u=2.117-Math.abs(i)*.039;
    const crest=(f?.069:.184)-Math.abs(i)*.072;
    g.surface('mane',()=>g.sweep(i===0?bright:mid,head,[
      [.53*x-.012,u-.091,1.053,.096,.065],
      [.77*x-.027,u-.024,1.028,.102,.085],
      [x-.026,u+.027,.953,.109,.088],
      [x*1.24+.018,u+crest*.56,.811,.117,.077],
      [x*1.3+.068,u+crest,.623,.076,.05],
      [x*1.45+.027,u+crest+.044,.497,.041,.031],
      [x*1.41+.008,u+crest+.113,.417,.002],
    ],[1,0,0],16));
  }
  blade(coat,[
    [0,2.003,.804,.159,.127],
    [0,1.997,.561,.18,.123],
    [0,1.906,.447,.173,.113],
    [0,1.716,.324,.116,.099],
    [0,1.625,.241,.002],
  ]);
  for(const s of sides) {
    for(let i=0;i<2;i++){
      const x=s*(.207+.158*i);
      blade(i?coat:dark,[
        [x*.86,2.053,.876,.132,.093],
        [x,1.886,.621,.142,.135],
        [x*1.24,1.756,.51,.124,.086],
        [x*1.311,1.621,.432,.104,.053],
        [x*1.211,1.446,.252,.004],
      ]);
    }
  }
}

export function spiritEar(g, f, s, bone, bright, glow) {
  const rows=refine(f ? [
    [.305,1.848,.836,.132,.102],
    [.411,1.991,.886,.192,.126],
    [.504,2.153,.875,.193,.122],
    [.59,2.326,.824,.179,.113],
    [.674,2.491,.721,.137,.091],
    [.749,2.652,.592,.082,.057],
    [.784,2.759,.534,.047,.034],
    [.787,2.844,.502,.004,.004],
  ]:[
    [.309,1.849,.856,.143,.132],
    [.423,1.981,.871,.186,.133],
    [.56,2.081,.852,.172,.127],
    [.683,2.144,.81,.14,.102],
    [.815,2.171,.752,.084,.063],
    [.929,2.22,.711,.004,.004],
  ]);
  g.surface('auricle',()=>g.skin(bright,bone,rows.length,32,(j,a)=>{
    const [x,y,z,w,d]=rows[j], t=j/(rows.length-1);
    const prev=rows[Math.max(j-1,0)], next=rows[Math.min(j+1,rows.length-1)];
    const b=Math.atan2(next[0]-prev[0],next[1]-prev[1]);
    const u=sin(a), front=cos(a);
    // Hollow centre, raised rolled rim. Mirror the texture at the centre,
    // leaving the entire back uninterrupted across the UV seam.
    const hollow = 1.27*clamp(front)**3.7 * Math.sin(t*Math.PI)**.46;
    const curl = d*(front-hollow+.157*u);
    return [s*(x+w*u*cos(b)),y-w*u*sin(b),z+curl,1-t,Math.acos(front)/Math.PI];
  },false,true,s<0));
  for (let i=0;i<3;i++) {
    const p=i-1;
    const at=(t,k,r,d)=>{
      const [x,y,z]=section(rows,t*(rows.length-1));
      return [s*(x+k*p),y-k*p*(f?.54:1.03),z+d,r,r*.63];
    };
    const tuft = [
      at(.121,.036,.018,-.008),
      at(.235,.041,.049,.011),
      at(.311,.053,.053,.021),
      at(.382,.053,.033,.043),
      at(.59-.087*Math.abs(p),.081,.003,.067)
    ];
    g.surface('innerEar',()=>g.sweep(i===1?glow:bright,bone,tuft,[s,f?-.49:-1.295,0],10));
  }
}


export function petalPin(g, ear) {
  // The post traverses the hollow of the ear. Its two cabochons sit in
  // small cups on the flower side and at the clasp on the reverse.
  g.sweep('gold', ear, [
    [.427,2.075,.738,.031], [.445,2.079,.84,.028], [.49,2.091,1.031,.038]
  ]);
  g.ball('gold',ear,.437,2.073,.772,.073,.083,.051);
  g.ball('rose',ear,.433,2.073,.742,.051,.059,.042);
  g.ball('bronze',ear,.48,2.089,.962,.081,.077,.059,0,18,8,.29);
  g.flower(ear,.489,2.094,1.018,.155,.30,'rose');
  const bone='EarDrop';
  g.ball('gold',bone,.563,2.061,1.032,.019);
  for(let i=0;i<2;i++){
    const x=.589+i*.074, z=1.08-.041*i, y=1.878-.071*i;
    g.sweep('gold',bone,[
      [.563,2.061,1.032,.007],
      [x-.007,2.012,1.04,.0065],
      [x,1.967,z-.011,.0065],
      [x,y+.046,z,.007],
    ],[1,0,0],8);
    g.ball('gold',bone,x,1.969,z-.011,.014,.021,.014,0,8,5);
    g.ball('dew',bone,x,y+.067,z-.002,.016,.017,.016,0,8,5);
    g.gem(bone,x,y+.013,z,.037,i?'flame':'rose','gold',.48);
    g.ball('gold',bone,x,y-.034,z,.011,.013,.011,0,8,4);
  }
}

export function hockTufts(g,rig,leg,f,bright,mid,glow){
  const {s,c,x,fore}=leg;
  const [,y,z]=rig.rest[c];
  // Each cuff traces the hock, including its backwards kick. Keep the
  // feathers outside the flexing knee and put the jewel on the shank.
  for(let i=0;i<2;i++){
    const d=i*.052, w=(fore?1:.939)*(f?.873:1.05);
    const plume=(dx,dy,dz,r)=>[x+s*(dx+d*.39),y+dy*w,z+dz,r,r*.714];
    g.surface('quill',()=>g.sweep(i?bright:mid,c,[
      plume(.034,-.027,.032,.022),
      plume(.081,.03,.005,.062),
      plume(.084,.082,-.042-d,.061),
      plume(.089,.127-d,-.137-d,.047),
      plume(.102,.14-d,-.226-d,.023),
      plume(.108,.187-d,-.266-d,.002),
    ],[s,.23,.2],12));
  }
  const [,py,pz]=rig.rest[leg.d];
  g.gem(c,x+s*.121,mix(y,py,.229),mix(z,pz,.229),fore?.034:.038,glow,'gold',s*Math.PI*.5);
}

// On the breast the fur lies under the chain, flows down behind the stones,
// then parts into a fan. On the shoulders the locks reverse direction and
// spread outward, revealing the smaller central wave down the nape.
export function ruff(g,fox,{bright,mid,dark,coat,glow}){
  const chest='Chest';
  const w=fox?.86:1;
  g.part('Ruff');
  const fan=(c,rows,axis=[1,0,0],finish='quill')=>
    g.surface(finish,()=>g.sweep(c,chest,rows,axis,16));
  fan(dark,[
    [0,1.641,.615,.263,.206],
    [0,1.586,.35,.31,.232],
    [0,1.55,.208,.298,.162],
    [0,1.418,-.047,.259,.103],
    [0,1.292,-.292,.018,.012],
  ]);
  for(const s of sides){
    const flip=rows=>rows.map(([x,...p])=>[x*s,...p]);
    const locks=fox ? [
      [.242,1.61,.297,-.094,.226,.19,mid],
      [.335,1.472,.462,-.23,.158,.151,bright],
      [.308,1.354,.381,-.089,-.04,.143,mid],
    ]:[
      [.187,1.626,.278,-.179,.204,.221,mid],
      [.292,1.533,.457,-.261,.318,.13,bright],
      [.379,1.381,.47,-.157,.199,.155,mid],
      [.32,1.223,.384,-.027,.104,.143,bright]
    ];
    for(const [i,[root,y,x,tip,rise,width,c]] of locks.entries()){
      const lift=fox?-.013:.091;
      fan(c,flip([
        [.213,y+.028,.683,.114,.079],
        [root,y,.524,width,.137*w],
        [x*.883,y+.023,.342,width*1.086,.136*w],
        [x,y+.058,.205,width*.868,.111*w],
        [x-.025,y+.079+rise*.146,.102+tip*.28,width*.62,.081*w],
        [x-.104,y+.035+rise*.59,tip+.068,width*.292,.039*w],
        [x-.141,y+rise+lift,tip,.003,.002]
      ]),[s*.423,1,.165],i===0?'mane':'quill');
    }
    // Stray filaments bridge the crown and mantle, including the back view.
    fan(fox?mid:bright,flip([
      [.067,1.77,.476,.122,.113],
      [.122,1.748,.272,.137,.132],
      [.117,1.669,.111,.094,.086],
      [.154,1.582,-.043,.085,.064],
      [.12,1.557,-.186,.051,.041],
      [.052,1.596,-.264,.002,.002],
    ]),[s,.051,.073],'mane');
    fan(dark,flip([
      [.133,1.542,.911,.116,.127],
      [.234,1.39,.884,.176,.152],
      [.29,1.234,.819,.14,.119],
      [.348,1.103,.73,.104,.087],
      [.379,1.041,.573,.009,.011]
    ]));
    fan(mid,flip([
      [.118,1.545,.886,.113,.122],
      [.19,1.321,.952,.119,.103],
      [.208,1.177,.942,.132,.109],
      [.187,1.053,.909,.105,.106],
      [.19,.946,.902,.067,.082],
      [.214,.841,.876,.003,.002]
    ]));
  }
  fan(bright,[
    [0,1.504,.92,.163,.134],
    [0,1.328,.966,.214,.129],
    [0,1.141,.963,.162,.108],
    [0,.964,.943,.104,.096],
    [0,.853,.914,.074,.086],
    [0,.727,.94,.003,.002]
  ]);
  for(const s of sides) {
    const flip=rows=>rows.map(([x,...p])=>[x*s,...p]);
    fan(fox?bright:glow,flip([
      [.192,1.332,.999,.049,.027],
      [.143,1.196,1.04,.078,.031],
      [.123,1.083,1.03,.063,.031],
      [.073,.995,1.023,.047,.026],
      [.021,.89,1.001,.002,.002],
    ]),[s,.098,0]);
  }
  g.part('Seal');
  for(const s of sides) {
    const chain=[
      [0,1.274,1.115,.039],
      [.123,1.299,1.081,.039],
      [.248,1.361,1.024,.041],
      [.35,1.392,.901,.031],
      [.401,1.446,.739,.028],
      [.388,1.538,.541,.022],
      [.218,1.615,.298,.021]
    ].map(([x,...a])=>[s*x,...a]);
    g.sweep(dark,chest,chain,[0,1,0],14);
    // Fluted beads pass beneath the overlapping cheek tufts. The cord
    // continues inside the nape even when the head turns away from it.
    for(let j=0;j<8;j++){
      const at=section(chain,2.23+.423*j);
      const [x,y,z]=at;
      const r=.051-.0012*j;
      if(j%3===0){
        g.ball('gold',chest,x,y,z,r,r*1.14,r,0,12,8);
        g.ball(glow,chest,x+s*r*.669,y,z+.003,.025,.032,.028,0,10,6);
      } else {
        g.ball(j%2?mid:bright,chest,x,y,z,r,r,r*.982,0,12,8);
        g.ball('gold',chest,x+s*r*.811,y+.021,z+.013,.009,.008,.011,0,8,4);
      }
    }
    for(const [j,[x,y,z]] of chain.entries())if(j===1||j===2){
      g.ball('gold',chest,x,y,z,.047,.05,.046,-s*.33,12,7);
      g.ball(bright,chest,x+s*.021,y,z+.027,.031,.034,.036,-s*.33,12,7);
    }
    // Keep the bail and its pendant attached in low-angle views.
    g.sweep('gold',chest,[
      [s*.009,1.164,1.142,.011],
      [s*.025,1.139,1.109,.011],
      [s*.014,1.103,1.092,.01],
      [0,1.079,1.08,.011],
    ],[1,0,0],8);
  }
  g.gem(chest,0,1.263,1.111,.123,glow,'gold');
  g.gem(chest,0,1.064,1.085,.05,bright,glow);
}
