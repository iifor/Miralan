import * as THREE from 'three';
import { color } from '@/content/palette';
import { creaturePalette } from './creature-paint';

// Pigments are part of the skin. Only the eye / inlay and the secondary
// accent are chosen by the game, including the colours a monster eats.
// Keep most of the authored collapse readable before the last ink
// drains to the ground. Applies only to defeated actors in the world.
export function meltProgress(dying:number){
  return THREE.MathUtils.smoothstep(dying,.414,1);
}
export const firstMark = -1, secondMark = -2;
const sealed=new WeakMap<THREE.ShaderMaterial,THREE.ShaderMaterial>();

export function bestiaryMaterial(base:THREE.Material){
  if(!(base instanceof THREE.ShaderMaterial))return base;
  let m=sealed.get(base);
  if(m)return m;
  m=new THREE.ShaderMaterial({
    vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,
    uniforms:{...base.uniforms,uCreaturePalette:{value:creaturePalette}},
    defines:{...base.defines,INK_EYES:'',PROP_ALBEDO:'',BESTIARY:''},
    side:THREE.DoubleSide
  });
  sealed.set(base,m);
  const material=m;
  base.addEventListener('dispose',()=>{sealed.delete(base);material.dispose()});
  return m;
}

/** Surface membership is immutable, so the crowd and the nearby skin use
 * the very same marks. The panel stores the signed front of each lens. */
export function prepareBestiary(geometry:THREE.BufferGeometry,lit:boolean){
  const channel=geometry.getAttribute('_hide');
  const pane=new Float32Array(channel.count*2);
  const original=new Float32Array(channel.count);
  const ink=color('ink');
  for(let i=0;i<channel.count;i++){
    const role=channel.getX(i);
    const value=channel.getY(i);
    const primary=role>=70&&role<=74;
    original[i]=primary?firstMark:role===75?secondMark:ink;
    pane[2*i]=role;
    pane[2*i+1]=primary?(value<0?-1:lit?1:.5):.5*value;
  }
  geometry.setAttribute('aPane',new THREE.BufferAttribute(pane,2));
  geometry.setAttribute('aPropAlbedo',geometry.getAttribute('color'));
  return original;
}

export const bestiaryPaint=/* glsl */ `
#ifdef BESTIARY
float moteHash(vec3 v){
  vec3 q=fract(v*vec3(.1137,.1023,.0979));
  q+=dot(q,q.yzx+17.49);
  return fract((q.x+q.z)*q.y);
}
float inkPowder(vec3 p){
  vec3 j=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  float a=mix(moteHash(j),moteHash(j+vec3(1,0,0)),f.x);
  float b=mix(moteHash(j+vec3(0,1,0)),moteHash(j+vec3(1,1,0)),f.x);
  float c=mix(moteHash(j+vec3(0,0,1)),moteHash(j+vec3(1,0,1)),f.x);
  float d=mix(moteHash(j+vec3(0,1,1)),moteHash(j+1.),f.x);
  return mix(mix(a,b,f.y),mix(c,d,f.y),f.z)-.5;
}
float inkDot(vec2 p,vec2 r,float edge){
  return 1.-smoothstep(.841,1.+edge,length(p/r));
}

vec4 inkLens(vec2 uv,float lid,int role,vec3 n,vec3 dye){
  float w=min(.7,length(fwidth(uv)));
  float aa=max(.012,.692*w);
  float r=length(uv);
  float y=uv.y-.074+.187*uv.x*uv.x;
  float gate=smoothstep(.013,.91,lid);
  float open=(1.-smoothstep(-aa,aa,abs(y)-1.226*gate))*smoothstep(0.,.11,gate);
  vec3 ink=vec3(.038,.019,.063);
  vec2 ext=role==71?vec2(.52,.65):role==72?vec2(.182,.77):role==73?vec2(.705,.279):vec2(.31);
  float pupil=inkDot(uv+vec2(0.,.033),ext,w);
  float outer=smoothstep(.766,.977+.251*w,r);
  float beams=sin(35.*atan(uv.y,uv.x+.00001)+6.*r);
  float striae=.101*beams*(1.-smoothstep(.038,.188,w));
  float key=smoothstep(.11,.759,lid);
  float depth=smoothstep(-.81,.6,uv.y);
  vec3 lamp=mix(dye,vec3(1.,.978,.857),.328+.348*(1.-depth));
  lamp*=1.024+striae-.291*depth+.193*smoothstep(.297,.695,r);
  lamp=mix(lamp,ink+vec3(.049,.075,.16)*smoothstep(-.11,.581,uv.y),pupil);
  float reflection=smoothstep(.037,.299,uv.y-.188*uv.x*uv.x)*(1.-smoothstep(.711-.12*w,.992,r));
  lamp=mix(lamp,vec3(.47,.594,.811),.25*reflection);
  lamp=mix(lamp,ink,outer);
  if(role==74){
    float ring=1.-smoothstep(.012,.047+aa,abs(r-.657));
    lamp=mix(dye*.193,dye*(1.26-.29*r),max(ring,pupil));
    lamp=mix(lamp,ink,outer);
  }
  float spot=inkDot(uv-vec2(-.21,.246),vec2(.169,.143),w*3.);
  spot+=.861*inkDot(uv-vec2(.277,.339),vec2(.071,.059),w*5.);
  lamp=mix(lamp,vec3(1.,1.,.964),spot*key);
  vec3 shell=mix(vec3(.118,.081,.154),vec3(.222,.291,.395),smoothstep(-.516,.644,uv.y));
  shell=mix(shell,ink,1.-smoothstep(.029,.083+aa,abs(y)));
  lamp=mix(shell,lamp,open);
  return vec4(5.+clamp(lamp.r,0.,1.),clamp(lamp.gb,0.,1.),1.);
}

vec4 beastSurface(vec3 n,float shade,vec2 uv,vec2 panel,vec3 linearColor){
  int slot=int(panel.x+.5);
  vec3 dye=vCoat;
  vec3 point=vCoatPosition;
  vec3 base=sRGBTransferOETF(vec4(linearColor,1.)).rgb;
  float sun=smoothstep(-.21,.913,dot(n,vec3(-.411,.711,.562)));
  float edge=pow(max(0.,1.-abs(n.z)),2.453);
  float light=clamp(dot(n,vec3(-.272,.536,.799)),0.,1.);
  float gloss=pow(light,21.);
  float width=length(fwidth(point));
  float detail=1.-smoothstep(.003,.016,width);
  float fine=1.-smoothstep(.0014,.006,width);
  float secondary=panel.y*2.;
  vec3 color=base;
  float polish=.318;
  if(slot>=71&&slot<=74)return inkLens(uv,panel.y,slot,n,dye);
  if(slot==70){
    float q=.17+.219*sun+.137*edge;
    vec3 c=mix(dye,vec3(1.,.974,.878),q)*(.849+.229*secondary);
    return vec4(5.+clamp(c.r,0.,1.),clamp(c.gb,0.,1.),1.);
  }
  if(slot==75)color=mix(color,dye,.814);
  if(slot==67||slot==68){
    float grain=inkPowder(point*79.);
    float band=1.-smoothstep(.014,.091+width,abs(n.y+.18*n.x-.31));
    color*=.748+.24*sun+.079*detail*grain;
    color+=vec3(.31,.198,.121)*band*(slot==67?.78:.248);
    color+=vec3(.31,.231,.144)*edge;
    color+=vec3(.293,.264,.191)*pow(light,5.);
    polish=slot==67?.853:.286;
  }else if(slot==65||slot==66){
    vec3 guide=point*vec3(126.,47.,96.);
    float hair=inkPowder(guide+inkPowder(point*34.)*.774);
    float brush=inkPowder(guide*vec3(1.9,.36,1.5));
    float shaft=1.-smoothstep(.001,.003+width,abs(uv.y));
    float comb=inkPowder(vec3(uv.y*27.,(uv.x-.651*abs(uv.y))*347.,.2));
    color*=1.+(slot==65?.273*hair:.362*comb)*detail+.191*brush*fine;
    if(slot==66)color+=vec3(.219,.173,.151)*shaft*detail;
    color+=vec3(.083,.119,.16)*edge;
    polish=slot==65?.081:.249;
  }else if(slot==77){
    float angle=atan(point.x,point.z+.0002);
    float r=length(point.xz);
    float v=point.y*18.;
    float u=angle*4.774648+.5*floor(v);
    float x=2.*fract(u)-1.;
    float y=fract(v);
    float arc=length(vec2(.73*x,1.-y));
    float aa=clamp(width*(14.+6./(.034+r)),.013,1.);
    float line=1.-smoothstep(.021,.067+aa,abs(arc-.763));
    float tip=1.-smoothstep(.12,.39+aa,length(vec2(x+.233,y-.441)));
    float dots=inkPowder(point*74.);
    float show=detail*smoothstep(.06,.19,r);
    color*=1.+show*(.086*dots-.071*cos(6.28318*y)-.26*line);
    color+=show*tip*vec3(.061,.119,.143)*(.41+.59*sun);
    color+=vec3(.112,.137,.18)*edge;
    polish=.417;
  }else if(slot==76){
    float sheen=inkPowder(point*157.);
    float pitch=uv.x*43.+sin(uv.y*37.);
    float mist=.079*cos(pitch)*sin(uv.y*86.);
    color*=1.+(.181*sheen+mist)*detail;
    polish=.139;
  }else if(slot==79){
    float highlight=pow(light,67.);
    color*=.934+.077*sun;
    color+=vec3(.148,.112,.216)*edge;
    color+=vec3(.092,.107,.117)*pow(light,3.);
    color=mix(color,vec3(1.,.939,.894),.367*highlight);
    polish=.085;
  }else if(slot==78){
    color+=vec3(.31,.339,.411)*edge;
    color+=vec3(.071,.267,.273)*pow(light,4.);
    polish=.978;
  }else if(slot==69){
    polish=.016;
  }else{
    // A soft reflected edge, interrupted by sparse particles in the
    // lacquer. The pattern lives in bind space and stays put under flex.
    float speck=inkPowder(point*94.);
    float cloud=inkPowder(point*8.+speck*.261);
    float value=n.y-.196*n.x;
    float band=1.-smoothstep(.009,.103+width,abs(value-.49));
    color*=1.+.164*cloud+.076*speck*detail;
    color+=vec3(.048,.074,.137)*band;
    color+=vec3(.091,.109,.173)*edge;
    polish=slot==64?.237:.172;
  }
  color+=polish*vec3(.777,.812,.998)*gloss;
  color*=.863+.149*sun;
  return figureSample(.232+.64*shade+.126*sun,color,n,false);
}
#endif
`;

// The first two components address frames in the same texture. The
// latter sample is needed only for a short blend at a change of action.
export const crowdVertex=/* glsl */ `
#ifdef BONE_CROWD
uniform highp sampler2D uVatTex;
attribute vec4 aVatAnim;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
mat3x4 poseRow(int start,int row) {
  return mat3x4(texelFetch(uVatTex,ivec2(start,row),0),
    texelFetch(uVatTex,ivec2(start+1,row),0),texelFetch(uVatTex,ivec2(start+2,row),0));
}
mat3x4 poseAt(int x,float sampleTime){
  int i=int(sampleTime);
  float d=fract(sampleTime);
  return poseRow(x,i)*(1.-d)+poseRow(x,i+1)*d;
}
mat3x4 crowdJoint(float joint){
  int x=int(joint+.5)*3;
  mat3x4 current=poseAt(x,aVatAnim.x);
  if(aVatAnim.z>0.)current=current*(1.-aVatAnim.z)+poseAt(x,aVatAnim.y)*aVatAnim.z;
  return current;
}
mat3x4 crowdSkin(){
    mat3x4 joints=crowdJoint(skinIndex.x)*skinWeight.x;
    if(skinWeight.y>0.)joints+=crowdJoint(skinIndex.y)*skinWeight.y;
    if(skinWeight.z>0.)joints+=crowdJoint(skinIndex.z)*skinWeight.z;
    if(skinWeight.w>0.)joints+=crowdJoint(skinIndex.w)*skinWeight.w;
    return joints;
}
#endif
`;
