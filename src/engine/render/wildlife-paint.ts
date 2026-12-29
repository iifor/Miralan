import * as THREE from 'three';
import { spiritPaint } from './spirit-paint';
import { faunaPaint } from './fauna-paint';

export const hide = {
  fur: 0,
  flank: 1,
  horn: 2,
  leather: 3,
  iris: 4,
  liner: 5,
  ear: 6,
  face: 7,
  muzzle: 8,
} as const;
export type Finish = (typeof hide)[keyof typeof hide];

// A broken double row beneath the spine, dispersing toward the belly.
// Keep the pattern on the animal in bind space. A filtered coverage field
// replaces hundreds of small ellipsoids that used to intersect the coat.
function sikaMarks() {
  const w = 512,
    h = 256,
    data = new Uint8Array(w * h);
  let seed = 3907;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function spot(u: number, v: number, r: number, shade: number) {
    const x = u * w,
      y = v * h,
      a = r * w,
      b = a * (0.77 + 0.49 * random()),
      phi = random() * 6.28;
    const x0 = Math.floor(x - 1.45 * a),
      x1 = Math.ceil(x + 1.45 * a);
    const y0 = Math.floor(y - 1.4 * b),
      y1 = Math.ceil(y + 1.4 * b);
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        const s = (i - x) / a,
          t = (j - y) / b;
        const d =
          Math.hypot(s + 0.107 * t, t) +
          0.089 * Math.cos(4 * s + 2 * t + phi) +
          0.083 * Math.sin(6 * t + phi) +
          0.158 * (random() - 0.5);
        const k = THREE.MathUtils.smoothstep(1.19 - d, 0, 0.55);
        const index = j * w + i;
        data[index] = Math.max(data[index]!, Math.round(k * shade * 255));
      }
  }
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 17; i++) {
      const u = 0.123 + 0.0444 * i + (j % 2 ? 0.021 : 0) + 0.027 * (random() - 0.5);
      const arch = 0.071 * Math.cos(2 * Math.PI * u) + 0.029 * Math.cos(u * 4 * Math.PI);
      const v = 0.817 - j * 0.118 + arch * (1 - 0.21 * j) + 0.096 * (random() - 0.5);
      const scatter = random();
      if (j > 0 && scatter < 0.105 + 0.069 * j + Math.max(0, u - 0.6) * 1.2) continue;
      spot(u, v, (0.0067 + 0.01 * random()) * (1.04 - 0.073 * j), 0.93 - 0.067 * j + 0.07 * random());
      if (random() < 0.19) spot(u + 0.015, v - 0.039, 0.004 + 0.003 * random(), 0.57);
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const coats = new WeakMap<THREE.Material, THREE.Material>();
export function herdMaterial(base: THREE.Material) {
  const existing = coats.get(base);
  if (existing) return existing;
  if (!(base instanceof THREE.ShaderMaterial)) return base;
  const material = new THREE.ShaderMaterial({
    vertexShader: base.vertexShader,
    fragmentShader: base.fragmentShader,
    uniforms: base.uniforms,
    defines: { PROP_ALBEDO: '', WILD_HIDE: '' },
    side: THREE.DoubleSide,
  });
  coats.set(base, material);
  base.addEventListener('dispose', () => {
    coats.delete(base);
    material.dispose();
  });
  return material;
}

export function deerMaterial(base: THREE.Material) {
  if (!(base instanceof THREE.ShaderMaterial)) return base;
  const marks = sikaMarks();
  const material = new THREE.ShaderMaterial({
    vertexShader: base.vertexShader,
    fragmentShader: base.fragmentShader,
    uniforms: { ...base.uniforms, uSikaMarks: { value: marks } },
    defines: { ...base.defines, PROP_ALBEDO: '', WILD_HIDE: '', SIKA_MARKS: '' },
    side: THREE.DoubleSide,
  });
  material.addEventListener('dispose', () => marks.dispose());
  return material;
}

// vPane.x selects a finish. vPane.y controls the white of the spots,
// eyelid opening or the strength of striations on a beam.
export const wildHide = /* glsl */ `
#ifdef WILD_HIDE
varying vec3 vHideBind;
#ifdef SIKA_MARKS
uniform sampler2D uSikaMarks;
#endif
float hairNoise(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1081,.1211,.1011));
  q+=dot(q,q.yzx+31.27);
  return fract((q.x+q.y)*q.z);
}
float fibre(vec2 p){
  vec2 d=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  float a=mix(hairNoise(d),hairNoise(d+vec2(1.,0.)),f.x);
  float b=mix(hairNoise(d+vec2(0.,1.)),hairNoise(d+1.),f.x);
  return mix(a,b,f.y)-.5;
}
// Filter the guard hairs in three-dimensional bind space. Projecting a
// comb onto just XY or ZY collapses the pattern at the shoulder and rump.
float meadowFibre(vec3 p) {
  vec3 i=floor(p), w=fract(p);
  w.z=w.z*w.z*(3.-2.*w.z);
  vec2 v=i.xy+i.z*vec2(41.,137.);
  return mix(fibre(v+w.xy),fibre(v+vec2(41.,137.)+w.xy),w.z);
}
float ellipse(vec2 p,vec2 radii,float aa){
  return 1.-smoothstep(.78,1.+aa,length(p/radii));
}
${faunaPaint}
${spiritPaint}
vec4 wildSample(vec3 linearColor,vec3 n,float shade,vec2 uv,vec2 finish){
  int slot=int(finish.x+.5);
  vec3 color=sRGBTransferOETF(vec4(linearColor,1.)).rgb;
  vec2 aa=fwidth(uv);
  float width=max(aa.x,aa.y);
  float facing=max(n.z,0.);
  float glint=clamp(.75*facing+.48*n.y-.31*n.x,0.,1.);
  if(slot>=40 && slot!=52)return relicSample(slot,color,n,shade,uv,finish.y,glint);
  float lining=0.;
  bool fieldFace=slot>=18 && slot<=22;
  bool face=slot==7||(slot>=9&&slot<=12);
  if(face){
    // A tapered aperture on the true cheek. The lid passes over a stable
    // pupil and sky reflection, without shrinking the lens into a line.
    vec2 e=(uv-vec2(.13,.022))/vec2(.038,.024);
    float x=e.x;
    float aaw=.016+min(1.1,width*19.);
    float shape=pow(max(0.,1.-.965*x*x),.778);
    float openEye=smoothstep(.02,.99,abs(finish.y));
    float baseline=e.y+.268*x;
    float v=baseline+.154*shape;
    float b=shape*(1.28*openEye-.31);
    float l=shape*(-.21-.58*openEye);
    float cut=max(max(l-v,v-b),abs(x)-.997);
    float duct=max(max(l-.105-v,v-b-.157),abs(x-.034)-1.059);
    float crease=1.-smoothstep(-aaw,aaw,duct);
    float aperture=(1.-smoothstep(-aaw,aaw,cut))*smoothstep(.032,.31,openEye);
    float sock=length(vec2(x*.804,baseline));
    float brow=1.-smoothstep(.09,.34+aaw,abs(baseline-1.642+.473*x*x));
    brow*=1.-smoothstep(.5,1.48,abs(x+.058));
    float hair=1.-smoothstep(.14,.54+aaw,abs(baseline+1.049*shape));
    hair*=1.-smoothstep(.91,1.47,abs(x-.23));
    color=mix(color,vec3(.955,.807,.632),.86*hair+.67*brow);
    color=mix(color,vec3(.198,.092,.076),.519*(1.-smoothstep(.84,1.63+aaw,sock)));
    color=mix(color,vec3(.056,.025,.034),crease);
    lining=.69*crease;
    if(aperture>.001){
      vec2 p=vec2((e.x-.052)*1.579*sign(finish.y),e.y+.016);
      float edge=width*28.;
    float radius=length(p);
    float a=atan(p.y,p.x+.0001);
    float rays=.085*cos(28.*a+sin(a*9.))*(1.-smoothstep(.03,.18,edge));
    vec3 iris=mix(vec3(.191,.086,.093),vec3(.714,.365,.14),clamp(.33-.69*p.y+rays,0.,1.));
    vec3 lens=mix(iris,vec3(.046,.027,.052),smoothstep(.79,.99,radius));
    if(slot==9)lens=mix(vec3(.432,.153,.042),vec3(1.,.679,.187),clamp(.63-.571*p.y+2.5*rays,0.,1.));
    else if(slot>=10)lens*=.84;
    float pupil=ellipse(p-vec2(0.,.012),slot==9?vec2(.309,.855):vec2(.655,.41),edge);
    lens=mix(lens,vec3(.037,.022,.056),pupil);
    float shine=ellipse(p-vec2(-.304,.315),vec2(.174,.209),edge)
               +.72*ellipse(p-vec2(.405,.218),vec2(.074,.091),edge);
    float sky=smoothstep(.107,.549,p.y)*(1.-smoothstep(.74,1.,radius));
    lens+=sky*vec3(.104,.142,.188)+.147*pow(glint,13.);
    lens=mix(lens,vec3(1.,.963,.87),clamp(shine,0.,1.));

      color=mix(color,lens,aperture);
    }
  }
  if(slot==5)return figureSample(.51,color,n,false);
  float near=1.-smoothstep(.0025,.017,width);
  vec2 p=uv;
  #ifdef SIKA_MARKS
  if(slot==1) {
    float mark=texture2D(uSikaMarks,uv).r;
    color=mix(color,vec3(1.,.896,.72),mark*finish.y);
    p.y+=.18*uv.x-.078*sin(6.45*uv.x);
    p*=vec2(1.35,.67);
  }
  #endif
  if(slot==27 || slot==31){
    float front=smoothstep(-.16,.387,finish.y);
    float shine=ellipse(uv-vec2(-.26,.348),vec2(.18,.141),width*3.7)
      +.71*ellipse(uv-vec2(.309,.143),vec2(.069,.058),width*6.);
    float sky=1.-smoothstep(.194,.616,abs(uv.y-.527+.193*uv.x));
    float rim=pow(1.-facing,2.65);
    color*=vec3(.46,.413,.402);
    color+=vec3(.154,.179,.228)*sky+vec3(.091,.166,.167)*rim;
    color+=vec3(.092,.128,.211)*smoothstep(1.,1.3,length(uv));
    if(slot==27){
      vec2 q=mat2(.848,.53,-.53,.848)*(uv*vec2(18.,23.));
      vec2 d=vec2(1.,1.732);
      vec2 a=mod(q,d)-.5*d;
      vec2 b=mod(q+.5*d,d)-.5*d;
      float facet=sqrt(min(dot(a,a),dot(b,b)));
      float fade=1.-smoothstep(.007,.026,width);
      color+=vec3(.051,.101,.109)*(1.-smoothstep(.083,.519,facet))*fade;
    }
    color=mix(color,vec3(1.,.963,.829),min(1.,front*shine+.484*pow(glint,26.)));
    return figureSample(.66,color,n,false);
  }else if(slot==28){
    float band=sin(41.*uv.x+26.*uv.y+6.18*facing);
    float sheen=pow(1.-facing,2.);
    color+=vec3(.061,.023,-.031)*band*(1.-smoothstep(.009,.071,width));
    color+=vec3(.051,.093,.101)*sheen+.082*pow(glint,8.);
    color+=.067*fibre(uv*75.)*near;
    return figureSample(.42+.227*shade,color,n,false);
  }else if(slot==38||slot==52){
    float lens=length(uv);
    float a=atan(uv.y,uv.x+.00001);
    float rays=cos(32.*a+.781*sin(9.*a))*(1.-smoothstep(.057,.221,width));
    color=mix(vec3(.059,.234,.207),vec3(.956,.836,.274),clamp(.649-.628*uv.y+.113*rays+.425*fibre(uv*22.),0.,1.));
    if(slot==52)color=mix(vec3(.024,.114,.193),vec3(.281,.961,.891),clamp(.445-.571*uv.y+.096*rays,0.,1.));
    color=mix(color,vec3(.043,.031,.042),smoothstep(.799,.896+width,lens));
    color=mix(color,vec3(.049,.039,.059),ellipse(uv,vec2(.639,.721),width));
    color+=vec3(.211,.228,.243)*smoothstep(.14,.78,uv.y)+.172*pow(glint,11.);
    color=mix(color,vec3(1.,.958,.798),ellipse(uv-vec2(-.316,.392),vec2(.162,.157),width));
    return figureSample(.671,color,n,false);
  }else if(slot==37){
    // Overlapping, staggered rows. Each plate ends with a narrow
    // underside shadow, fading out at its projected pixel footprint.
    float z=uv.x,v=finish.y;
    float a=atan(uv.y,v+.000001);
    float ed=length(fwidth(vHideBind));
    float fade=1.-smoothstep(.006,.031,ed);
    float head=smoothstep(.032,.189,z);
    float band=abs(v+.081-.343*z);
    float stripe=(1.-smoothstep(.049,.167+ed*8.,band))*smoothstep(-.808,.02,z);
    color=mix(color,vec3(.119,.102,.071),.874*stripe);
    // A continuous diamond lattice, staggered by half a row with a
    // shallow scallop. Keep an even number of rows around the seam.
    vec2 q=vec2(13.31*z-.216*cos(2.*a),a*3.8197186);
    q.x+=.097*cos(3.14159*q.y);
    vec2 c=vec2(q.x+.5*q.y,q.x-.5*q.y);
    vec2 d=fract(c)-.5;
    float crown=smoothstep(-.027,.102,z)*smoothstep(-.164,.396,v);
    vec2 large=c*.5+vec2(.061*sin(q.y)-.071*cos(14.*z),-.061*sin(q.y)-.071*cos(14.*z));
    vec2 plate=fract(large)-.5;
    vec2 lane=abs(d);
    float scale=max(lane.x,lane.y)+.117*min(lane.x,lane.y)*smoothstep(.34,.489,min(lane.x,lane.y));
    float ridge=max(abs(plate.x),abs(plate.y));
    float edge=smoothstep(.396,.541,scale);
    float hue=hairNoise(floor(c))-.5;
    float crest=1.-smoothstep(.018,.36,abs(d.x-d.y));
    float lower=1.-smoothstep(-.853,-.574,v);
    float scute=abs(fract(15.1*z-.235*v)-.5);
    float under=max(lower,head*(1.-smoothstep(-.31,.063,v)));
    float flank=mix(edge,smoothstep(.436,.528,ridge),crown);
    float lip=0.;
    if(z>-.27){
      float jaw=abs(v+.387+.095*sin(4.951*z));
      lip=(1.-smoothstep(.012,.086+ed*11.,jaw))*smoothstep(.023,.221,z);
    }
    float scaleShade=mix(flank,smoothstep(.357,.514,scute),under);
    float polish=.129*hue-.112*(d.x+d.y)+.072*crest;
    color*=1.+fade*(polish*(1.-max(under,crown))-.416*scaleShade*(1.-.394*head));
    color=mix(color,vec3(.163,.073,.042),.92*lip);
    float scratch=meadowFibre(vHideBind*139.);
    float keel=(1.-smoothstep(.008,.061,abs(scale-.342)))*fade;
    color+=vec3(.095,.096,.049)*keel*(.624+.591*hue)*(1.-max(crown,under));
    color+=vec3(.73,.686,.577)*pow(glint,13.)*(.94+fade*(.549-scale+.449*d.y+scratch*.334));
    color+=vec3(.086,.139,.188)*pow(1.-facing,3.);
  }else if(slot==34){
    float f=length(uv),phi=atan(uv.y,uv.x+.0001);
    float grain=fibre(37.*uv);
    float edge=max(.021,width*1.643);
    float rays=sin(38.*phi+2.*sin(14.*phi))*fibre(uv*17.);
    vec3 iris=mix(vec3(.496,.177,.042),vec3(1.,.804,.149),clamp(.645-.76*uv.y+.622*grain+.276*rays,0.,1.));
    iris=mix(iris,vec3(.098,.061,.028),smoothstep(.767,.844+edge,f));
    iris+=.146*(1.-smoothstep(.014,.107+edge,abs(f-.881)));
    iris=mix(iris,vec3(.042,.028,.061),ellipse(uv-vec2(.015,.014),vec2(.731,.512),edge));
    iris+=vec3(.143,.206,.228)*smoothstep(.087,.62,uv.y);
    iris+=vec3(.183,.174,.138)*pow(glint,17.);
    float sky=ellipse(uv-vec2(-.341,.377),vec2(.176,.152),edge)+.94*ellipse(uv-vec2(-.082,.479),vec2(.055,.058),edge);
    float openEye=smoothstep(.014,.967,abs(finish.y));
    float row=uv.y-.113*uv.x+.177*uv.x*uv.x-.036;
    float widthEye=sqrt(max(0.,1.-uv.x*uv.x));
    float cut=max(row-.895*openEye,-row-1.111*openEye);
    float overlap=-.703+1.279*widthEye;
    vec3 outer=mix(vec3(.163,.389,.103),vec3(.639,.803,.277),clamp(.49+.44*uv.y+.71*grain+.196*overlap,0.,1.));
    float thin=1.-smoothstep(.031,.107+edge,abs(cut));
    outer=mix(outer,vec3(.153,.076,.032),thin*smoothstep(.103,.637,widthEye));
    outer+=vec3(.12,.159,.038)*pow(glint,6.);
    float aperture=(1.-smoothstep(-edge,.002+edge,cut))*smoothstep(.003,.157,openEye)*step(.0,finish.y);
    color=mix(outer,mix(iris,vec3(1.,.976,.869),sky),aperture);
    return figureSample(mix(.54*shade+.213,.673,aperture),color,n,false);
  }else if(slot==35||slot==36){
    float ed=length(fwidth(vHideBind));
    float ripple=meadowFibre(47.*vHideBind);
    float pore=meadowFibre(161.*vHideBind);
    float fade=1.-smoothstep(.004,.016,ed);
    if(slot==35){
      float z=vHideBind.x,y=vHideBind.y,x=abs(vHideBind.z);
      float side=y-(.402+.326*z+.137*z*z);
      float w=.038+.023*sin(z*7.43+.08);
      float dark=1.-smoothstep(.55*w,.992*w+ed,abs(side));
      dark*=smoothstep(.071,.327,x)*(1.-smoothstep(.649,.843,z));
      vec3 stripe=vec3(.139,.092,.071)+.163*ripple;
      color=mix(color,vec3(1.,.953,.739),smoothstep(.04,.36,x)*(1.-smoothstep(.036,.067+ed,abs(side+.021))));
      color=mix(color,stripe,dark);
      float jaw=y-.469+.083*(z-.479)-.291*pow(max(0.,z-.555),2.);
      float mouth=smoothstep(.336,.494,z)*(1.-smoothstep(.003,.009+ed,abs(jaw)));
      color=mix(color,vec3(.169,.065,.076),mouth);
    }
    color*=1.+.214*fade*ripple+.124*pore*(1.-smoothstep(.002,.006,ed));
    color+=vec3(.331,.377,.236)*pow(glint,28.)*(.934+.579*ripple*fade);
    color+=vec3(.147,.174,.053)*pow(1.-facing,2.7);
  }else if(slot==33){
    float a=atan(uv.y,finish.y+.00001);
    float scale=length(fwidth(vHideBind));
    float hair=meadowFibre(vHideBind*vec3(225.,77.,98.));
    float wobble=.32*meadowFibre(vHideBind*26.)+.197*hair*(1.-smoothstep(.002,.007,scale));
    float v=sin(46.*uv.x+1.21*cos(4.*a)+.671*sin(7.*a)+wobble);
    float feather=.116+min(1.,fwidth(v)*.89);
    color=mix(vec3(.101,.069,.102),color,smoothstep(-.084-feather,-.084+feather,v));
    color=mix(color,vec3(.57,.369,.148),.826*smoothstep(.821,.981,uv.x));
    color=mix(color,vec3(.113,.074,.117),.81*(1.-smoothstep(-.945,-.236,uv.y)));
    color*=1.+.227*hair*(1.-smoothstep(.0029,.012,scale));
    color+=vec3(.152,.121,.089)*pow(glint,6.);
  }else if(slot==32){
    // Faint granular pigment beneath the translucent crust and a second,
    // narrow lobe on the polished edges of the shell.
    float ed=length(fwidth(vHideBind));
    float grain=meadowFibre(41.*vHideBind);
    float sand=meadowFibre(136.*vHideBind);
    float base=1.-smoothstep(.006,.026,ed);
    float speck=1.-smoothstep(.0024,.008,ed);
    color*=1.+.38*grain*base+.193*sand*speck;
    color+=vec3(.289,.157,.074)*smoothstep(.193,.42,grain+.132*sand*speck)*base;
    color+=vec3(.229,.176,.159)*pow(glint,9.)*(1.+sand*speck)*finish.y;
    color+=vec3(.377,.317,.285)*pow(glint,39.)*finish.y;
    color+=vec3(.131,.127,.151)*pow(1.-facing,4.)*finish.y;
  }else if(slot==30){
    float seam=smoothstep(.32,.5,abs(uv.y-.5));
    float taut=pow(abs(sin(3.14159*uv.y)),.5);
    float lines=sin(104.*uv.x+8.*uv.y+.417*sin(43.*uv.y+2.13*uv.x));
    float wash=fibre(uv*17.)*.18+.08*lines;
    color*=1.+.178*seam+wash*(1.-smoothstep(.013,.041,width));
    color+=vec3(.116,.092,.135)*pow(glint,8.)*(.378+.742*taut);
    color+=vec3(.166,.067,.039)*pow(1.-facing,3.);
    color+=vec3(.067,.059,.047)*smoothstep(.93,.982,uv.x);
  }else if(slot==29){
    float ed=length(fwidth(vHideBind));
    float tuft=meadowFibre(vHideBind*vec3(89.,22.,59.));
    float down=meadowFibre(vHideBind*vec3(297.,117.,146.)+tuft*.841);
    float fleece=.262*tuft+.319*down;
    color*=1.+fleece*(1.-smoothstep(.003,.014,ed));
    color+=vec3(.19,.136,.072)*pow(1.-facing,3.);
  }else if(slot==26){
    vec3 bind=vHideBind;
    vec3 fw=fwidth(bind);
    float size=max(fw.x,max(fw.y,fw.z));
    float fade=1.-smoothstep(.002,.009,size);
    float fluff=meadowFibre(bind*vec3(64.,102.,113.));
    float down=meadowFibre(bind*vec3(111.,323.,337.)+fluff*.833);
    float soft=pow(1.-facing,2.2);
    color+=vec3(.047,.111,.164)*fluff*fade;
    color+=vec3(.041,.116,.183)*down*fade;
    color+=vec3(.058,.027,.051)*soft;
  }else if(slot==25){
    float shaft=1.-smoothstep(.00034,.0024+width,abs(uv.y));
    float comb=fibre(vec2(421.*(uv.x-.62*abs(uv.y)),21.*uv.y));
    float barb=fibre(vec2(141.*(uv.x-.64*abs(uv.y)),14.*uv.y));
    float pattern=(.294*comb+.178*barb)*(1.-smoothstep(.001,.006,width));
    float shimmer=pow(glint,7.)*.2*(.3+.7*abs(finish.y));
    color*=1.+pattern+.096*near*barb;
    color+=vec3(.641,.829,1.)*shimmer+vec3(.166,.158,.128)*shaft*near;
  }else if(slot==23){
    vec2 uvN=vec2(abs(uv.x)-.487,uv.y+.062);
    uvN.y-=.497*uvN.x;
    vec2 local=uvN*vec2(5.041,3.583);
    float gate=smoothstep(.316,.691,finish.y);
    float rim=length(local);
    float edge=min(.86,width*3.);
    color=mix(color,vec3(.972,.531,.409),.286*gate*ellipse(local+vec2(.0,.63),vec2(1.269,.818),edge));
    color=mix(color,vec3(.11,.041,.048),gate*(1.-smoothstep(.814-edge,1.18+edge,rim)));
    float seam=1.-smoothstep(.018,.049+width,abs(uv.x));
    color*=1.-.248*seam*gate*(1.-smoothstep(-.282,.04,uv.y));
    color+=fibre(uv*17.)*vec3(.047,.051,.048)*(1.-smoothstep(.023,.069,width));
    color+=vec3(.249,.197,.196)*pow(glint,16.)*smoothstep(1.,1.22,rim);
  }else if(slot==14 || slot==16 || slot==24 || fieldFace){
    bool brindled=slot==24 || (fieldFace && fract(finish.x)>.15);
    vec3 bind=fieldFace?vHideBind:vec3(uv,finish.y);
    vec3 fw=fwidth(bind);
    float radius=max(fw.y,fw.z);
    float fine=1.-smoothstep(.0013,.0053,radius);
    float medium=1.-smoothstep(.003,.012,radius);
    float show=1.-smoothstep(.009,.024,radius);
    float tuft=meadowFibre(bind*vec3(7.,41.,41.));
    bind.yz+=vec2(.0032,-.0025)*tuft;
    float stray=meadowFibre(bind*vec3(36.,217.,217.));
    float down=meadowFibre(bind*vec3(78.,461.,461.));
    float satiny=slot==14?1.:brindled?.82:.59;
    color*=1.+satiny*(.079*tuft*show+.179*stray*medium+.31*down*fine);
    if(brindled){
      float coarse=meadowFibre(bind*vec3(13.,39.,43.));
      float tip=smoothstep(.257,.753,bind.y)*.296;
      color=mix(color,vec3(.255,.144,.128),smoothstep(.117,.399,stray+coarse*.351)*medium*tip);
      color+=vec3(.11,.085,.051)*smoothstep(.121,.448,down-.31*tuft)*fine;
    }else if(slot==14){
      float roots=smoothstep(.836,1.24,bind.y)*(1.-smoothstep(.131,.734,bind.x));
      float guard=meadowFibre(bind*vec3(22.,318.,318.));
      color=mix(color,vec3(.214,.118,.109),
        smoothstep(.254,.44,guard+.184*down)*roots*fine*.621);
      color=mix(color,vec3(1.,.86,.66),
        smoothstep(.224,.446,-guard-.231*stray)*roots*fine*.621);
    }
    color+=vec3(.106,.084,.067)*pow(glint,11.)*(.942+.245*tuft);
    if(fieldFace)return fieldEye(color,n,shade,slot,uv,finish.y,glint);
  }else if(slot==15){
    float braid=sin(395.*uv.x+844.*abs(uv.y))*(1.-smoothstep(.002,.007,width));
    color*=1.+.097*braid*(1.-finish.y);
    color+=vec3(.471,.364,.193)*pow(glint,11.)*finish.y;
    color+=vec3(.109,.095,.072)*pow(facing,9.)*finish.y;
    color+=vec3(.081,.102,.112)*pow(1.-facing,3.)*finish.y;
  }else if(slot==13){
    float t=uv.y+.005*cos(uv.x*11.+uv.y*23.);
    float swathe=fibre(vec2(uv.x*5.,t*181.));
    float strand=fibre(vec2(uv.x*9.,t*558.+.827*swathe));
    float wisps=fibre(vec2(uv.x*13.,t*987.));
    float silk=(.291*swathe+.32*strand+.179*wisps)*near;
    float highlight=pow(glint,6.)*(.714+silk);
    color*=1.+silk;
    color+=vec3(.189,.149,.112)*highlight;
    color+=vec3(.094,.089,.097)*pow(glint,27.)*near*(.7+strand);
  }else if(slot==2){
    float vein=fibre(vec2(23.*uv.x+.65*sin(uv.y*13.),uv.y*4.));
    color*=1.+.454*vein*(1.-smoothstep(.022,.11,width));
    float fluting=sin(uv.x*62.832+.71*sin(uv.y*27.));
    color+=.045*fluting*(1.-smoothstep(.02,.05,width));
    color+=vec3(.134,.097,.042)*pow(glint,9.)*finish.y;
  } else if(slot==3||slot==8){
    color+=vec3(.34,.307,.316)*pow(glint,19.)*finish.y;
    color+=.047*near*fibre(uv*131.);
    if(slot==8){
      vec2 d=(vec2(abs(uv.x),uv.y)-vec2(.033,-.106))/vec2(.016,.0072);
      d.y+=.56*d.x+.54*d.x*d.x;
      float st=length(d);
      float fuzz=.11+width*57.;
      color=mix(color,vec3(.486,.303,.207),.76*(1.-smoothstep(.04,.44+fuzz,abs(st-1.05)))*smoothstep(-.1,.76,d.y));
      color=mix(color,vec3(.038,.02,.034),1.-smoothstep(.86-fuzz,1.+fuzz,st));
    }
  } else {
    if(slot==6){
      float qs=uv.x*.81+.022*cos(uv.y*17.);
      float guard=fibre(vec2(336.*qs,41.*uv.y));
      float ridge=abs(qs)+guard*.022;
      color+=vec3(.23,.19,.145)*smoothstep(.019,.075,ridge)*guard*near;
      p=p.yx;
    }
    if(face){
      p.y+=uv.x*.26+.039*cos(uv.x*16.+.3);
      // Small clusters of whisker follicles just under the bridge.
      vec2 spot=vec2(uv.x-.289,uv.y+.096+.42*(uv.x-.289));
      vec2 freckles=fract(spot*vec2(87.,103.)+.197*cos(spot.yx*267.))-.5;
      float dots=(1.-smoothstep(.058,.201,length(freckles)))*
        (1.-smoothstep(.011,.031,length(spot*vec2(.7,1.16))));
      color*=1.-.42*dots*(1.-smoothstep(.0008,.0026,width));
    }
    float longHair=fibre(vec2(p.x*43.,p.y*279.+sin(44.*p.x)*.86));
    float down=fibre(vec2(p.x*87.,p.y*597.+longHair*1.1));
    float fade=1.-smoothstep(.001,.0058,width);
    float nap=(.129*longHair*near+.135*down*fade);
    float fleck=fibre(vec2(p.x*16.,p.y*125.+.45*cos(p.x*37.)));
    color*=(1.+(nap+.107*near*fleck)*(face?.67:1.));
    color+=vec3(.071,.053,.041)*pow(glint,12.)*(.65+near*.35);
    if(face&&slot!=7){
      float dark=1.-smoothstep(.21,.414,max(color.r,color.b));
      float nose=smoothstep(.251,.332,uv.x)*dark;
      color+=vec3(.291,.263,.309)*nose*pow(glint,19.);
      color+=vec3(.072,.074,.068)*nose*fibre(uv*315.)*near;
    }
    color+=vec3(.021,.014,.011)*smoothstep(.22,.84,n.y);
  }
  color*=mix(vec3(.809,.813,.913),vec3(1.04,1.011,.975),smoothstep(-.86,.72,n.y));
  return figureSample(mix(.83*shade+.097,.679,lining),color,n,false);
}
#endif
`;
