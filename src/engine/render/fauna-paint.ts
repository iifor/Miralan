// The eye is laid onto the actual orbital surface. Both lids slide
// independently of the iris, so even a closed eye has a stable contour.
export const faunaPaint = /* glsl */ `
#ifdef WILD_HIDE
vec4 fieldEye(vec3 color,vec3 n,float shade,int slot,vec2 uv,float lid,float light) {
  vec2 aa=fwidth(uv);
  float width=min(.78,max(aa.x,aa.y));
  float open=smoothstep(.012,1.,abs(lid));
  vec3 espresso=vec3(.087,.047,.069);
  float x=uv.x;
  float edge=pow(max(0.,1.-x*x),slot==19?.821:slot==18?.799:.572);
  float mid=uv.y+(slot==19?.142:slot==18?.215:.014)*x;
  float lower=edge*(-.218-.682*open);
  float upper=edge*(-.218+1.175*open);
  float cut=max(max(mid-upper,lower-mid),abs(x)-1.);
  float mask=1.-smoothstep(-.025-width,.045+width,cut);
  float wing=smoothstep(.797,1.093,abs(x));
  float stroke=max(max(mid-upper-.149+.107*wing,lower-mid-.096+.078*wing),abs(x)-1.059);
  float k=1.-smoothstep(-.05-width,.044+width,stroke);
  float rim=length(vec2(.844*x,mid));
  color=mix(color,espresso,.312*(1.-smoothstep(.89,1.411+width,rim)));
  color=mix(color,espresso,k);
  if(mask>.0001) {
    vec2 q=vec2((x-.052)*sign(lid)*(slot==19?1.257:slot==18?1.212:1.069),uv.y-.02);
    float r=length(q);
    float a=atan(q.y,q.x+.0001);
    float fibres=.084*cos(a*23.+.866*sin(a*7.))*(1.-smoothstep(.05,.232,width));
    float halo=smoothstep(.334,1.,r);
    vec3 fleck=slot==19?vec3(.444,.889,.693):slot==20?vec3(.992,.619,.197):
       slot==21?vec3(.201,.45,.538):slot==22?vec3(.733,.381,.248):vec3(.762,.387,.165);
    vec3 iris=mix(vec3(.181,.092,.098),fleck,clamp(.372-.554*q.y+fibres,0.,1.));
    iris=mix(iris,espresso,smoothstep(.764,1.,r));
    vec2 pupil=slot==19?vec2(.364,.88):slot==20?vec2(.691,.412):
      slot==21?vec2(.694,.787):slot==22?vec2(.697,.72):vec2(.666,.691);
    float pupilEdge=length(q/pupil);
    vec3 lens=mix(vec3(.037,.02,.046),iris,smoothstep(.935-width,1.02+width,pupilEdge));
    lens+=(1.-halo)*smoothstep(.061,.685,q.y)*vec3(.137,.165,.211);
    lens+=pow(light,18.)*vec3(.116,.15,.229);
    float shine=ellipse(q-vec2(-.303,.328),vec2(.206,.228),width)
      +.741*ellipse(q-vec2(.326,.135),vec2(.078,.092),width);
    lens=mix(lens,vec3(1.,.964,.874),min(shine,1.));
    color=mix(color,lens,mask*smoothstep(.06,.28,open));
  }
  color*=mix(vec3(.809,.813,.913),vec3(1.04,1.011,.975),smoothstep(-.86,.72,n.y));
  return figureSample(mix(shade*.83+.097,.698,k),color,n,false);
}
#endif
`;
