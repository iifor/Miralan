// Fine surface marks on the six landmark residents. Each coating is
// evaluated in the rest pose and fades with the pixel footprint.
export const spiritPaint = /* glsl */ `
#ifdef WILD_HIDE
vec4 relicSample(int slot, vec3 color, vec3 n, float shade, vec2 uv, float field, float glint) {
  float ed=length(fwidth(vHideBind));
  float range=1.-smoothstep(.004,.021,ed);
  float small=1.-smoothstep(.0018,.008,ed);
  float facing=max(0.,n.z);
  float rim=pow(1.-facing,2.4);
  if(slot==43||slot==51){
    float width=min(.6,length(fwidth(uv)));
    float x=uv.x;
    float open=smoothstep(.013,.969,abs(field));
    float v=uv.y+.218*x*x-.084;
    float edge=max(.023,width*1.27);
    float gate=1.-smoothstep(-edge,edge,abs(v)-(.048+open*1.24));
    float r=length(uv);
    float ring=1.-smoothstep(.794,.957+edge,r);
    float radial=.119*cos(27.*atan(uv.y,uv.x+.0001));
    vec3 iris=color*(.578-.377*uv.y+radial*(1.-smoothstep(.019,.147,width)));
    iris=mix(iris,vec3(.072,.038,.075),ellipse(uv,(slot==51?vec2(.599,.731):vec2(.779,.799)),width));
    iris=mix(vec3(.071,.029,.037),iris,ring);
    iris+=vec3(.114,.114,.196)*smoothstep(.134,.67,uv.y);
    float star=ellipse(uv-vec2(-.233,.351),vec2(.259,.189),width);
    star+=.849*ellipse(uv-vec2(.316,.22),vec2(.086,.079),width);
    iris=mix(iris,vec3(1.,.989,.849),star);
    vec3 lid=color*.29+vec3(.686,.63,.567);
    if(slot==51){
      lid=vec3(.391,.176,.081)+.074*fibre(vec2(12.,2.)*uv);
      iris+=vec3(.143,.063,.037)*smoothstep(.227,.814,r);
    }
    lid=mix(lid,vec3(.172,.072,.041),1.-smoothstep(.067,.114+edge,abs(v)));
    color=mix(lid,iris,gate*smoothstep(.014,.207,open)*step(.0,field));
    return figureSample(.716,color,n,false);
  }
  if(slot==40){
    float cloud=meadowFibre(vHideBind*11.);
    float pore=meadowFibre(vHideBind*213.);
    float polish=1.-smoothstep(.53,.711,field);
    color*=1.+cloud*.246*range+pore*.128*small;
    float dew=pow(glint,16.)*(.91+cloud*.483+pore*small);
    color+=vec3(.413,.234,.156)*dew*polish;
    color+=vec3(.157,.077,.018)*rim*polish;
  }else if(slot==41||slot==42){
    float fibers=meadowFibre(vHideBind*vec3(113.,31.,136.));
    float grain=meadowFibre(vHideBind*231.);
    color*=1.+fibers*.17*range+grain*small*.153;
    color+=vec3(.113,.092,.039)*rim;
    color+=vec3(.099,.042,.013)*pow(glint,7.);
    if(slot==41)shade=.411*shade+.299;
  }else if(slot==44){
    vec3 p=vHideBind*vec3(49.,6.1,54.);
    float wave=meadowFibre(p*.211);
    p.xz+=.813*wave;
    float grain=meadowFibre(p);
    float pore=meadowFibre(p*vec3(3.68,5.,3.68));
    float fissure=smoothstep(.19,.403,grain+.105*wave+.148*pore*small);
    float core=1.-smoothstep(.01,.109,abs(grain-.187));
    color*=1.+wave*.307+grain*.246*range+.281*pore*small-.497*fissure*range;
    color+=vec3(.05,.041,.016)*core*range;
    color+=vec3(.137,.084,.053)*pow(glint,9.)*(.531+grain);
  }else if(slot==45){
    float angle=uv.x,t=uv.y;
    float fade=1.-smoothstep(.016,.102,length(fwidth(uv)));
    float pleat=cos(angle*47.+sin(7.*t)*.23);
    float vein=sin(angle*142.-3.*t);
    color*=1.+fade*(pleat*.169+vein*.137);
    color+=vec3(.219,.145,.049)*pow(glint,5.);
    color+=vec3(.237,.154,.049)*smoothstep(.837,.989,t);
    shade=.473*shade+.374;
  }else if(slot==48){
    float a=atan(uv.y,field+.00001);
    vec2 q=vec2(uv.x*13.8,a*5.729578);
    q.x+=.25*cos(q.y*.73);
    // Lay neighbouring bands half a scale apart. The visible margin
    // switches along the bisector of two arcs, not a horizontal line.
    vec2 size=vec2(1.732,1.);
    vec2 grid=vec2(q.x*1.732, q.y);
    vec2 la=mod(grid,size)-.5*size;
    vec2 lb=mod(grid+.5*size,size)-.5*size;
    vec2 d=dot(la,la)<dot(lb,lb)?la:lb;
    float edge=length(d+vec2(.322,0.));
    float face=smoothstep(.248,.397,uv.x);
    float edgeLine=1.-smoothstep(.027,.122+ed*6.,abs(edge-.73));
    float sheen=smoothstep(-.117,.572,field);
    float soft=(1.-face)*range;
    color*=1.+soft*(.186*d.x-.24*edgeLine+.127*(hairNoise(floor(q))-.5));
    color+=vec3(.184,.177,.162)*soft*(1.-smoothstep(.016,.071,abs(edge-.641)))*sheen;
    color+=vec3(.103,.178,.184)*rim;
    color+=vec3(.509,.461,.317)*pow(glint,14.)*(.961+soft*(.72*d.y+1.21*d.x));
  }else if(slot==50){
    // The axial coordinate is continuous from the nape to the end of
    // the tail. Derive the polar angle after skinning the cross section
    // so scale rows wrap cleanly over the centreline.
    float t=uv.x;
    float a=atan(abs(field)+.00001,uv.y);
    float back=1.-smoothstep(2.,2.186,a);
    float row=36.*t;
    float strip=3.1831*a;
    float w=min(1.,length(fwidth(vec2(row,strip))));
    float fade=1.-smoothstep(.18,.743,w);
    float band=floor(row);
    float pitch=strip+band*.5;
    float v=fract(pitch)-.5;
    float x=fract(row);
    float r=.143+.559*sqrt(max(0.,1.-3.987*v*v));
    float scale=x-r;
    float front=1.-step(.0,scale);
    float arch=1.24*sqrt(scale*scale+.0001);
    float seam=1.-smoothstep(.01,.086+w*.542,arch);
    float wire=1.-smoothstep(.011,.079+w*.653,abs(scale+.122));
    float center=front*abs(v)+(1.-front)*(.5-abs(v));
    float depth=scale+front;
    float relief=.786*depth-.419+.239*(1.-2.749*center);
    float gilt=wire*smoothstep(.631,.955,cos(2.0944*floor(pitch)+1.571*band));
    color*=1.+fade*back*(relief*.61-.46*seam);
    color+=vec3(.16,.31,.294)*wire*fade*back;
    color=mix(color,vec3(.984,.726,.244),.649*gilt*back*fade);
    float plate=cos(232.478*t+.136*uv.y);
    color*=1.+fade*(1.-back)*(.077*plate-.11*smoothstep(.789,.995,-plate));
    color+=vec3(.176,.28,.306)*rim;
    color+=vec3(.441,.661,.672)*pow(glint,14.)*(.773+fade*back*relief*.745);
  }else if(slot==60){
    float x=abs(vHideBind.z),y=vHideBind.y,z=vHideBind.x;
    float corner=smoothstep(1.113,1.168,z);
    float line=.997+.053*(1.-smoothstep(1.087,1.25,z))+.047*smoothstep(1.291,1.493,z)+.009*cos(x*51.);
    float q=y-line;
    float lip=(1.-smoothstep(.001,.007+ed*.75,abs(q)))*corner;
    float lower=(1.-smoothstep(.003,.014+ed,abs(q+.009)))*corner;
    float cheeks=smoothstep(1.003,1.044,y)*(1.-smoothstep(1.117,1.243,y));
    float fleck=meadowFibre(vHideBind*88.);
    color*=1.+.079*range*fleck;
    float stripe=1.-smoothstep(.004,.014+ed,abs(y-1.085-.011*sin(48.*z)));
    color=mix(color,vec3(.933,.601,.213),.734*cheeks*stripe*smoothstep(.161,.217,x));
    color=mix(color,vec3(1.,.749,.494),lower);
    color=mix(color,vec3(.236,.057,.084),lip);
    float blaze=1.-smoothstep(.009,.024+ed,abs(x-.022-.018*sin(26.*z)));
    color=mix(color,vec3(1.,.832,.452),.796*blaze*smoothstep(1.132,1.241,y));
    color+=vec3(.181,.136,.157)*pow(glint,6.);
    color+=vec3(.093,.126,.164)*rim;
  }else if(slot==49){
    float v=uv.y*field;
    float u=uv.x;
    float fold=.5+.5*cos(v*6.28318+.107*sin(13.*u));
    float fade=1.-smoothstep(.14,.61,fwidth(v));
    float beam=1.-smoothstep(.023,.114+fwidth(v),abs(fract(v)-.5));
    float wisp=fibre(vec2(u*5.711,v*10.01));
    float border=smoothstep(.824,.99,u);
    float silk=fade*(.249*fold+.127*wisp-.116);
    color=mix(color,vec3(.934,.986,.973),.125+.236*border);
    color*=1.+silk;
    float fray=min(1.-u,min(uv.y,1.-uv.y));
    float selvedge=1.-smoothstep(.004,.019+fwidth(fray),fray);
    color=mix(color,vec3(.993,.883,.656),.772*selvedge);
    color+=vec3(.216,.179,.087)*beam*fade;
    color+=vec3(.197,.199,.194)*pow(glint,6.)*(.659+.719*fold*fade);
    color+=vec3(.107,.127,.134)*rim;
    shade=.53*shade+.299;
  }else if(slot==47){
    float band=meadowFibre(17.*vHideBind);
    float vein=meadowFibre(53.*vHideBind);
    float split=abs(vein+.597*band);
    float glaze=1.-smoothstep(.031,.135,split);
    float internal=sin(33.*vHideBind.y+3.11*band);
    float facet=sin(7.*n.x+5.*n.y+3.*vHideBind.y);
    float refractEdge=1.-smoothstep(.05,.28,min(uv.x,1.-uv.x));
    float flake=1.-smoothstep(.016,.081,abs(fract(vHideBind.y*7.-3.15*vHideBind.z+band*.34)-.5));
    color*=.857+.22*band*range+.113*internal+.157*facet;
    color+=vec3(.095,.144,.121)*flake*range;
    color+=vec3(.167,.248,.217)*refractEdge*range;
    color+=vec3(.073,.152,.109)*glaze*range;
    color+=vec3(.212,.279,.256)*rim;
    color+=vec3(.811,.946,.99)*pow(glint,12.)*field;
    shade=.46*shade+.387;
  }else if(slot==53){
    vec2 x=(uv+vec2(0.,.073))*vec2(5.31,4.57);
    vec2 stepSize=vec2(1.,1.73205);
    vec2 a=mod(x,stepSize)-.5*stepSize;
    vec2 b=mod(x-.5*stepSize,stepSize)-.5*stepSize;
    vec2 local=dot(a,a)<dot(b,b)?a:b;
    vec2 p=abs(local);
    float radius=max(p.x,dot(p,vec2(.5,.866)));
    float aa=min(.23,length(fwidth(x)));
    float cell=smoothstep(.458-aa,.498+aa,radius);
    float band=1.-smoothstep(.014,.039+aa,abs(.386-radius));
    float wire=smoothstep(.411,.661,field);
    float line=clamp(cell+.593*band,0.,1.);
    float finish=mix(.2,.87,1.-wire)+line*.367;
    float grain=meadowFibre(vHideBind*61.);
    color*=1.+.304*grain*range;
    color=mix(color,vec3(.287,.728,.664),wire*.792*(1.-smoothstep(.071,.23+aa,radius)));
    color=mix(color,vec3(.897,.608,.24),wire*line);
    color+=vec3(.749,.626,.336)*pow(glint,11.)*finish+vec3(.217,.279,.217)*rim;
    color+=vec3(.077,.086,.117)*pow(glint,3.);
  }else if(slot==54){
    float scuff=meadowFibre(vHideBind*23.);
    float calyx=meadowFibre(vHideBind*8.+scuff*.447);
    float pore=meadowFibre(vHideBind*103.);
    float stain=smoothstep(.121,.361,calyx+.289*scuff+.136*pore);
    color=mix(color,vec3(.056,.31,.289),stain*.63);
    color*=1.+scuff*.301*range+.261*pore*small;
    color+=vec3(.451,.338,.194)*pow(glint,9.)*(.928+.249*pore*small-.682*stain);
    color+=vec3(.174,.137,.051)*rim;
  }else if(slot==55){
    // A tapered aperture under the glaze. The eye pigment sits along the
    // lower sweep of each red brush mark, with a small inner flame.
    float x=abs(uv.x),y=uv.y;
    float v=(x-.157)/.115;
    float arc=1.-v*v;
    float cut=y-.971-.025*v-.017*v*v;
    float width=min(.06,ed*.928+.001);
    float upper=pow(max(0.,arc),.748);
    float lid=smoothstep(.052,.947,abs(field));
    float opening=upper*(.007+.047*lid);
    float eye=1.-smoothstep(.0003,width+.0015,max(abs(cut)-opening,(abs(v)-1.)*.087));
    float up=1.-smoothstep(.0001,.004+width,abs(cut-.041*upper-.03)-.012*max(0.,1.-.786*v*v));
    float whisker=1.-smoothstep(.0002,.004+width,abs(cut+.062*upper+.03)-.011*max(0.,1.-.78*v*v));
    float sweep=smoothstep(.034,.143,x)*(1.-smoothstep(.251,.295,x));
    float tip=1.-smoothstep(.01,.15+6.*width,length(vec2(x*2.33,(y-1.104)*1.38)));
    float forehead=abs(x-.048*sin((y-1.018)*16.));
    float seal=(1.-smoothstep(.005,.012+width,forehead))*smoothstep(.99,1.065,y)*(1.-smoothstep(1.11,1.16,y));
    float tear=ellipse(vec2(x-.159,y-.85),vec2(.013,.027),ed*38.);
    float edge=abs(y-.766-.592*x);
    float bevel=1.-smoothstep(.012,.029+width,edge);
    vec3 ink=vec3(.113,.039,.084),iron=vec3(.783,.079,.104);
    float cheek=1.-smoothstep(.01,.106,length(vec2(x-.211,y-.886)));
    color=mix(color,vec3(.981,.49,.473),.581*cheek);
    float mark=clamp(max(up,whisker)*sweep+tip+seal+tear+bevel*.409,0.,1.);
    color=mix(color,iron,mark);
    float nose=ellipse(vec2(x,y-.846+.37*x),vec2(.034,.018),ed*21.);
    float smile=1.-smoothstep(.0009,.003+width,abs(y-.806+.009*cos(x*66.)));
    color=mix(color,ink,max(nose,smile*(1.-smoothstep(.041,.065,x))));
    float r=length(vec2(v,cut*9.63));
    vec3 glow=mix(vec3(.563,1.,.986),vec3(.082,.319,.363),smoothstep(.04,.363,r));
    glow=mix(glow,ink,smoothstep(.223,.488,r));
    glow=mix(ink,glow,lid);
    float gleam=ellipse(vec2(v+.176,cut*8.4-.149),vec2(.127,.073),ed*19.);
    glow=mix(glow,vec3(1.),gleam*lid);
    color=mix(color,glow,eye);
    color+=vec3(.317,.311,.301)*pow(glint,18.)*(1.-eye);
    color+=.032*small*meadowFibre(vHideBind*168.);
    return figureSample(mix(.728*shade+.155,.734,eye),color,n,false);
  }else if(slot==59){
    // A couched chrysanthemum centred on the hood's jade button.
    vec2 q=(uv-vec2(.75,.388))*vec2(2.296,1.356);
    float r=length(q);
    float a=atan(q.y,q.x+.00001);
    float w=length(fwidth(q));
    float f=cos(8.*a);
    float sun=.124+.026*f;
    float silk=1.-smoothstep(.003,.007+w,abs(r-sun));
    float gold=1.-smoothstep(.002,.005+w,abs(r-sun-.016));
    float ring=1.-smoothstep(.002,.004+w,abs(r-.076));
    float fleck=1.-smoothstep(.004,.009+w,length(vec2(.024*sin(8.*a),r-.202+.018*f)));
    float fill=(1.-smoothstep(.109,.159,r))*(.5+.5*f);
    float fade=1.-smoothstep(.015,.065,w);
    color*=1.+.09*meadowFibre(vHideBind*162.)*small;
    color=mix(color,vec3(.096,.675,.73),(.454*fill+.76*silk)*fade);
    color=mix(color,vec3(.991,.719,.314),max(max(gold,ring),fleck)*fade);
    color+=vec3(.082,.132,.247)*pow(glint,7.)+.187*rim*vec3(.35,.76,.876);
  }else if(slot==58){
    float v=uv.y;
    float t=uv.x;
    float rays=47.1239*v+.059*cos(16.*t);
    float fade=1.-smoothstep(.016,.078,length(fwidth(uv)));
    vec2 curl=vec2(fract(5.5*v)-.5,2.87*(t-.831));
    float wave=length(curl);
    float f=length(fwidth(uv))*.91;
    float edge=1.-smoothstep(.002,.01+f,abs(t-.93));
    float rim=1.-smoothstep(.003,.012+f,abs(t-.985));
    float arc=(1.-smoothstep(.011,.04+f*3.,abs(wave-.393)))*smoothstep(.768,.804,t);
    float crest=(1.-smoothstep(.007,.031+f*3.,abs(wave-.247)))*smoothstep(.765,.806,t);
    float border=1.-smoothstep(.007,.012+f,min(v,1.-v));
    float brocade=sin(t*209.)*sin(rays*2.+t*24.);
    color*=1.+.124*brocade*fade+.214*cos(rays-.37*t);
    color=mix(color,vec3(.41,.924,.846),.769*(arc+.68*crest));
    color=mix(color,vec3(.994,.726,.33),.899*max(max(border,rim),edge));
    color+=vec3(.081,.119,.221)*pow(glint,6.);
  }else if(slot==56){
    float t=uv.y;
    float fade=1.-smoothstep(.011,.047,length(fwidth(uv)));
    float wave=cos(62.83*uv.x+2.3*sin(14.*t));
    float knot=sin(t*311.)*sin(uv.x*146.)*fade;
    float trim=1.-smoothstep(.003,.009+ed,abs(t-.921));
    float border=1.-smoothstep(.004,.013+ed,abs(t-.986));
    float cloud=1.-smoothstep(.009,.018+ed,abs(.855+.032*wave-t));
    color*=1.+.089*knot;
    if(field>.5)color=mix(color,vec3(.968,.677,.217),max(trim,max(border,cloud*.661)));
    color+=vec3(.109,.173,.266)*pow(glint,6.)+.191*rim*vec3(.37,.76,.872);
  }else if(slot==57){
    float lines=.167*range*cos(69.*uv.y);
    float weave=.091*small*fibre(uv*127.);
    color+=vec3(.079,.125,.038)*(1.+lines+weave);
    color+=vec3(.139,.183,.201)*pow(facing,1.9);
    return figureSample(.969,color,n,false);
  }else if(slot==46){
    float mist=meadowFibre(vHideBind*37.);
    color+=vec3(.107,.157,.109)*mist*range;
    color+=vec3(.187,.349,.316)*rim;
    color+=vec3(.851,.946,.914)*pow(glint,28.)*field;
    color+=vec3(.183,.233,.189)*pow(glint,5.)*field;
  }
  color*=mix(vec3(.874,.814,.838),vec3(1.,.998,.983),smoothstep(-.83,.703,n.y));
  return figureSample(.813*shade+.132,color,n,false);
}
#endif
`;
