// Bind coordinates follow the flank as it bends. Colours and the low
// frequency markings stay in the shared, mipmapped shoal atlas.
export const fishVertex = /* glsl */ `
#ifdef FISH
attribute vec4 aFish;
attribute float aLip;
varying vec4 vFish;
varying vec2 vWrist;
#ifdef USE_INSTANCING_COLOR
// Horizontal tangent of a travelling wave, normalised to unit length.
// Integrating the tangent bends the fish without changing its spine length.
vec2 fishTangent(float t,float scale){
  vec2 beat=vec2(cos(3.77*t),-sin(3.77*t));
  float curl=instanceColor.b;
  float stroke=dot(instanceColor.rg,2.*t*beat+3.77*t*t*vec2(beat.y,-beat.x));
  float dz=stroke*(1.-.23*abs(curl))+.074*curl*t;
  return normalize(vec2(.896*scale,dz));
}
#endif
#endif
`;

export const fishStroke = /* glsl */ `
#ifdef FISH
  vCardUv=uv;
  vFish=aFish;
  vWrist=vec2(position.z,aLip);
  #ifdef USE_INSTANCING_COLOR
    // Travel down the spine; keep the head nearly still. The axial
    // shortening compensates the transverse excursion at the tail.
    float tail=clamp((.216-position.x)/.896,0.,1.);
    float size=length(instanceMatrix[2].xyz);
    float reach=length(instanceMatrix[0].xyz)/size;
    // The four members have distinct sizes. Vary dorsal markings with
    // those stable proportions, keeping the eye and the jaw registered.
    if(aPane.x<.5){
      float offset=clamp((size-.941)*7.2,-1.,1.);
      float field=smoothstep(.067,.21,aFish.x)*(1.-smoothstep(.634,.775,aFish.x));
      vec2 bend=vec2(.0039*sin(17.*aFish.y+11.*aFish.x),.043*cos(21.*aFish.x));
      vCardUv+=offset*bend*field;
    }
    vec2 axis=fishTangent(tail,reach);
    vec2 delta=fishTangent(.1127017*tail,reach)*5.+fishTangent(.5*tail,reach)*8.
      +fishTangent(.8872983*tail,reach)*5.;
    delta/=18.;
    float lateral=clamp(.896*tail*reach*delta.y,-.161,.161);
    transformed.x+=.896*tail*(1.-delta.x)+position.z*axis.y/reach;
    transformed.z=position.z*axis.x+lateral;
    objectNormal.xz=vec2(axis.x*objectNormal.x+axis.y*objectNormal.z*reach,
                         axis.x*objectNormal.z-axis.y*objectNormal.x/reach);
    // Shoulder paddles sweep from a fixed root, with a slight delayed
    // twist across the rays. Barbels trail beneath the lower jaw.
    if(aPane.x>3.5&&aPane.x<5.5){
      float stroke=.82*instanceColor.g+.18*instanceColor.r;
      float blade=aFish.x*aFish.x;
      transformed.y+=blade*.15*stroke;
      transformed.z+=blade*.083*instanceColor.r*sign(position.z);
      objectNormal.y-=stroke*blade;
    }
    if(aPane.x>5.5&&aPane.x<6.5)transformed.y+=aFish.x*.052*instanceColor.g;
    float breathe=.006*instanceColor.g*smoothstep(.872,.987,aFish.x);
    transformed.y+=breathe*(1.-smoothstep(-.01,.0,aLip));
  #endif
#endif
`;

export const fishPaint = /* glsl */ `
#ifdef FISH
varying vec4 vFish;
varying vec2 vWrist;

float fishGrain(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1231,.1691,.1169));
  a+=dot(a,a.yxz+12.73);
  return fract((a.x+a.y)*a.z);
}

vec3 armour(vec3 enamel,vec2 q,float strength,float light) {
  // Alternating arcs overlap by half a pitch. Evaluate both neighbouring
  // rows before choosing the leading edge. Suppress the glints as a scale
  // approaches one screen pixel.
  vec2 aa=fwidth(q);
  float w=clamp(max(aa.x,aa.y),.02,1.);
  float coverage=(1.-smoothstep(.114,.53,w))*strength;
  float band=floor(q.y);
  vec2 dy=vec2(fract(q.y),1.-fract(q.y));
  vec2 stagger=.5*mod(vec2(band,band+1.),2.);
  vec2 shift=.72*sqrt(max(vec2(0.),.626-dy*dy));
  vec2 centre=floor(q.x+shift-stagger)+stagger;
  centre-=2.*step(vec2(.789),dy);
  bool next=centre.y>centre.x;
  float cx=next?centre.y:centre.x;
  float local=q.x-cx;
  float t=next?dy.y:dy.x;
  float rim=local+(next?shift.y:shift.x);
  float cut=1.-smoothstep(-w*.25,.096+w*.54,rim);
  float lip=1.-smoothstep(.03,.114+w,abs(rim-.127));
  float seed=fishGrain(vec2(cx,band+(next?1.:0.)));
  float bevel=1.-smoothstep(.0,.39,abs(rim-.26));
  float plate=bevel*(.63+.82*seed)*(1.-smoothstep(.15,.83,t));
  float foil=.096*plate+.078*lip-.267*cut+.121*(seed-.53);
  vec3 pearl=mix(vec3(1.1,.95,.66),vec3(.61,.925,1.14),seed);
  return enamel*(1.+coverage*foil)+pearl*coverage*plate*.243*light;
}

vec3 fishEye(vec3 skin,vec2 q,float cool,float aa) {
  q.x*=sign(vWrist.x);
  float r=length(q);
  float az=atan(q.y,q.x+.001);
  float ring=1.-smoothstep(.12,.318+aa,abs(r-1.09));
  vec3 outer=mix(vec3(.179,.124,.081),vec3(.057,.112,.149),cool);
  float light=clamp(.52+q.y*.58,0.,1.);
  vec3 socket=mix(outer,skin+.2,light);
  skin=mix(skin,socket,.81*ring);
  vec3 amber=mix(vec3(.98,.698,.24),vec3(.733,.869,.872),cool);
  float spoke=.134*cos(az*36.+sin(az*12.))*(1.-smoothstep(.02,.17,aa));
  vec3 iris=mix(outer,amber,clamp(.51-.62*q.y+spoke,0.,1.));
  iris=mix(iris,vec3(.02,.057,.088),smoothstep(.764-aa,1.+aa,r));
  float aperture=length(q-vec2(-.044,.071));
  iris=mix(vec3(.021,.041,.048),iris,smoothstep(.542-aa,.58+aa,aperture));
  iris+=vec3(.107,.161,.209)*smoothstep(.036,.574,q.y);
  float pin=1.-smoothstep(.107-aa,.167+aa,length(q-vec2(.226,.336)));
  pin+=.71*(1.-smoothstep(.032-aa,.078+aa,length(q+vec2(.38,.18))));
  iris=mix(iris,vec3(.991,.994,1.),clamp(pin,0.,1.));
  return mix(skin,iris,1.-smoothstep(.97-aa,1.064+aa,r));
}


vec3 fishLustre(vec3 paint,vec2 part,vec3 n){
  vec2 uv=vFish.xy;
  float u=uv.x,v=uv.y;
  int region=int(part.x+.5);
  int type=int(part.y+.5);
  bool barb=type==2||type==4;
  bool pelagic=type==5||type==7;
  bool bronze=type==1||type==2;
  float cool=pelagic||type==6||type==0?1.:0.;
  vec2 df=fwidth(uv);
  float face=clamp(abs(n.z),0.,1.);
  float glint=clamp(.589*n.y+.775*face-.196*n.x,0.,1.);
  float sun=pow(glint,13.);
  float edge=1.-smoothstep(.04,.64,face);
  if(region!=0){
    // The fan is parameterised from its hinge to the free edge. Both
    // leading and reflected sides of a ray stay on its fold during a turn.
    float rays=region==1?18.:region==2?(type==6?14.:12.):region==4?11.:7.;
    float count=(v+.009*u*sin(26.*v+u*2.))*rays;
    float line=fract(count);
    float fade=1.-smoothstep(.19,.57,max(df.x,df.y)*rays);
    float bar=cos(6.283185*line);
    float ridge=smoothstep(.48,.951,bar)-.68*smoothstep(.41,.981,-bar);
    float margin=1.-smoothstep(.016,.059,min(v,1.-v));
    float sheer=smoothstep(.26,.99,u)*(.45+.55*face);
    vec3 rain=mix(vec3(.98,.833,.584),vec3(.534,.855,.97),cool);
    vec3 membrane=mix(paint,rain,.20*sheer);
    membrane*=1.+.317*fade*ridge;
    membrane+=rain*(.155*sun+.14*edge)*u;
    membrane=mix(membrane,paint*.46,.38*margin);
    if(region==6)return mix(vec3(.81,.47,.19),rain,u);
    if(region==7)return type==7?mix(vec3(.91,.54,.102),rain,u*.78):paint*.79;
    return membrane;
  }

  float line=v-.5-.035*sin(4.*u);
  float flank=smoothstep(.04,.168,u)*(1.-smoothstep(.668,.746,u));
  float gleam=1.-smoothstep(.21,.802,abs(v-.52));
  float waist=1.-smoothstep(.05,.155,abs(line+.05));
  float pearl=smoothstep(.24,.65,v)*(1.-smoothstep(.69,.86,v));
  float pearlLight=sun*(.66+.34*pearl);
  vec3 sky=mix(vec3(.78,.91,.93),vec3(.44,.713,1.0),cool);
  float scales=bronze?31.:type==4?32.:type==6?46.:type==0?38.:62.;
  float rows=bronze?16.:type==4?15.:type==6?19.:17.;
  vec2 pattern=vec2(u*scales+.29*cos(7.1*v),rows*(v-.019*sin(4.*u)));
  float cover=bronze?.96:type==4?.57:type==6?.78:pelagic?.33:.47;
  // Pores trace a very fine lateral line under the eye, broken at each scale.
  paint=armour(paint,pattern,cover*flank*gleam,pearlLight);
  float pore=.66+.34*sin(6.283185*pattern.x);
  float lateral=(1.-smoothstep(.002,.009+df.y,abs(line+.036)))*flank;
  paint*=1.-.19*lateral*pore*(1.-smoothstep(.003,.018,df.x));
  paint+=sky*((.061*sun+.063*waist)*flank+.118*edge+.045*pearl);
  float gill=.736-.029*cos((v-.49)*9.2)+.019*(v-.52)+.009*sin(v*22.);
  float jaw=smoothstep(.154,.346,v)*(1.-smoothstep(.657,.788,v));
  float scratch=(1.-smoothstep(.0006,.0046+df.x,abs(u-gill)))*jaw;
  float border=(1.-smoothstep(.001,.008+df.x,abs(u-gill-.0063)))*jaw;
  float relief=(1.-smoothstep(.011,.057,abs(u-gill-.03)))*jaw;
  float groove=(1.-smoothstep(.001,.004+df.x,abs(u-gill-.053+.016*sin(17.*v))))*jaw;
  paint=mix(paint,sky,.22*relief);
  paint+=vec3(.067,.037,.014)*relief*(.5+.5*cos(67.*v+11.*u));
  paint*=1.-.138*groove-.371*scratch;
  paint+=vec3(.91,.739,.53)*border*(.21+.14*sun);
  float cheek=smoothstep(.718,.79,u)*(1.-smoothstep(.87,1.,u))*(1.-smoothstep(.073,.181,abs(v-.422)));
  float blush=(type==3?.86:type==6?.52:.24)*(.66+.34*cos((u-.735)*16.))*cheek;
  paint=mix(paint,vec3(.933,.453,.357),blush);
  float silver=1.-smoothstep(.024,.123,abs(v-.326-1.4*(u-.86)));
  paint+=silver*cheek*vec3(.145,.139,.108);

  // Work in measured cheek height instead of latitude: the lip follows
  // the jaw on a sharp open-water snout as well as on a carp's blunt muzzle.
  float d=1.-u;
  float curve=barb?.066:pelagic?-.107:type==3?-.087:-.035;
  float split=vWrist.y-curve*d+.005*sin(27.*d);
  float lip=smoothstep(type==3?.839:pelagic?.862:.895,.939,u);
  float da=max(.0007,fwidth(split));
  float mouth=lip*(1.-smoothstep(.00034,.00275+da,abs(split)));
  paint=mix(paint,vec3(.093,.078,.064),mouth*.883);
  paint+=vec3(.177,.126,.077)*lip*(1.-smoothstep(.002,.006+da,abs(split+.0047)));
  vec2 air=vec2((u-.935)*113.,(v-.605+.37*(u-.935))*42.);
  paint=mix(paint,vec3(.08,.094,.116),.83*(1.-smoothstep(.31,1.+df.x*106.,length(air))));
  float aa=clamp(length(fwidth(vFish.zw))*.44,.008,.571);
  if(u>.747){
    paint=fishEye(paint,vFish.zw,cool,aa);
  }
  return paint;
}
#endif
`;
