// The eye card hugs a modelled socket, even at full closure. All pigment
// coordinates travel with the surface, including the secondary light in the iris.
export const sculptVertex = /* glsl */ `
#ifdef SCULPT
attribute vec3 aSculptColor;
varying vec3 vSculptColor;
uniform vec3 uExpression;
#endif
`;

export const sculptFragment=/* glsl */ `
#ifdef SCULPT
varying vec3 vSculptColor;
uniform vec3 uExpression;
vec3 paintedEye(vec2 uv, vec3 colour) {
  vec2 p = uv - uExpression.yz;
  float ring = length(vec2(p.x * 1.62,p.y-.13));
  float aa=min(.56, .57*fwidth(ring));
  float light=1.-smoothstep(-.89,.52,p.y);
  vec3 paper = mix(vec3(.95,.87,.776),vec3(.995,.977,.911),light);
  paper*=1.-.27*smoothstep(.25,.89,p.y);
  vec3 iris=mix(.37*colour,colour,.11+.89*light);
  // A crescent of honey under the pupil, a dark limbal ring and an upper shadow.
  iris+=vec3(.31,.22,.083)*max(0.,-p.y)*(1.-smoothstep(.64,.99,ring));
  vec3 pupil=vec3(.119,.062,.106);
  iris=mix(iris,pupil,1.-smoothstep(.48-aa,.55+aa,ring));
  iris=mix(iris,pupil,smoothstep(.77-aa,.95+aa,ring));
  iris=mix(pupil,iris, .31+.69*(1.-smoothstep(.15,.71,p.y)));
  vec3 albedo=mix(iris,paper,smoothstep(.97-aa,1.065+aa,ring));
  float sparkle = 1. - smoothstep(.173-aa,.251+aa,length((p-vec2(-.18,.39))*vec2(1.59,1.)));
  float fleck = 1. - smoothstep(.072-aa,.153+aa,length((p-vec2(.237,-.43))*vec2(1.59,1.)));
  return mix(albedo,vec3(1.,.992,.94), (.99*sparkle+.83*fleck)*(1.-smoothstep(.17,.66,aa)));
}
vec4 sculptSample(vec3 n, vec3 light, float shade, float kind, float grain, float folds, vec2 uv){
  float soft = smoothstep(-.5,.93,dot(n,vec3(-.38,.57,.721)));
  float spec = pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.01)))),26.);
  vec3 c = vSculptColor;
  if (kind==5.) {
    c = paintedEye(uv,c);
    shade = .68+.18*shade;
  } else if(kind==9.) {
    float phase=6.283*(uv.x*6.+.15*sin(uv.y*5.4+uv.x*6.28));
    float detail=1.-smoothstep(.5,2.81,fwidth(phase));
    float band=abs(n.y-.18*n.x-.458);
    float gloss=1.-smoothstep(.06,.30+fwidth(band),band);
    float rake=.54*sin(phase)+.46*sin(.49*phase);
    c*=1.+.111*detail*rake;
    c+=vec3(.126,.122,.142)*gloss*(.93+.24*rake*detail)+vec3(.059,.048,.051)*spec;
    shade=.83*shade+.155*soft;
  } else if(kind==8.) {
    // Staggered petal repeats woven into the shoulder yoke.
    vec2 p=vec2(uv.x*14.,uv.y);
    float ramp=fwidth(p.x);
    float detail=1.-smoothstep(.065,.38,ramp);
    float x=abs(fract(p.x)-.5);
    float edge=abs(uv.y-.36-.14*cos(x*6.283));
    float petal=length(vec2((x-.21)*7.,(uv.y-.35-.44*x)*13.));
    float stitch=(1.-smoothstep(.009,.022+fwidth(edge),edge))*.32+
      (1.-smoothstep(.7,1.05+fwidth(petal),petal))*.36;
    c=mix(c,vec3(.921,.725,.423),stitch*detail);
    c*=.95+.054*grain+.04*sin(6.283*p.x)*detail;
  } else if(kind==2.) {
    c *= mix(vec3(.942,.871,.916),vec3(1.,1.,.992),.56*soft+.44*shade);
    c += spec * vec3(.045,.023,.017);
    shade = shade*.70+.22*soft+.08;
  } else if(kind==4.) {
    float band=abs(n.y-.37*n.x-.35);
    float reflection=1.-smoothstep(.009,.16+fwidth(band),band);
    c*=.69+.31*soft;
    c+=vec3(.44,.372,.301)*(.72*reflection+spec);
    shade=.33+.63*shade;
  } else if(kind==6.) {
    shade=.56+.26*shade;
  } else if(kind==7.) {
    c+=vec3(.43,.415,.321)*spec;
    shade=.4+.6*shade;
  } else {
    c *= 1.+grain*.41+.065*folds;
    if(kind==3.) {
      float band = 1.-smoothstep(.0,.36,abs(n.y-.38-.217*n.x));
      c+=vec3(.111,.104,.135)*band+.045*spec;
    }
  }
  return figureSample(shade,c,n,kind==2.);
}
#endif
`;
