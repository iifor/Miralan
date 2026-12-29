import { color, MAX_COLORS, PALETTE } from '@/content/palette';

// Only red selects a saved palette entry. Green identifies the finish, so
// a gold iris and a gold ferrule can still receive very different light.
export const inkSurfaces = {
  ink: 0,
  a: 1,
  b: 2,
  slate: 3,
  gold: 4,
  light: 5,
  kohl: 6,
  eye: 7,
  jewel: 8,
  plume: 9,
  horn: 10,
  fur: 11,
  spark: 12,
} as const;

export const creaturePalette = new Float32Array(PALETTE.flatMap((p) => p.rgb));

export const creatureVertex = /* glsl */ `
#if defined(INK_CREATURE) || defined(INK_EYES)
  uniform vec3 uCreaturePalette[${MAX_COLORS}];
  varying vec3 vCoat;
  varying vec3 vCoatPosition;
#endif
`;

// Textured figures store colour bytes and two four-bit view normals without
// rounding in the RGBA16F buffer. Reserve the sign of red for skin.
export const figurePacking = /* glsl */ `
vec4 figureSample(float shade, vec3 albedo, vec3 n, bool bareSkin) {
  // Paint the silhouette before normal quantisation. Reconstructing the rim
  // from four-bit normals produces blocks that crawl over a turning cheek.
  float rim = 1. - smoothstep(.04, .60, abs(n.z));
  float sky = smoothstep(-.28, .72, n.y);
  vec3 light = vec3(1.,.81,.62) * smoothstep(.43,.81,shade) * .20;
  light += vec3(.055,.091,.154) * sky;
  albedo += rim * light * (bareSkin ? .43 : 1.);
  vec3 rgb = floor(clamp(albedo, 0.0, 1.0) * 255.0 + 0.5);
  vec2 xy = floor(clamp(n.xy * 0.5 + 0.5, 0.0, 1.0) * 15.0 + 0.5);
  float red = rgb.r + 256.0 * floor(xy.x * 0.5);
  return vec4(shade, bareSkin ? -1.0 - red : red,
    -16.0 - rgb.b * 4.0 - dot(mod(xy, 2.0), vec2(2.0, 1.0)),
    rgb.g + 256.0 * floor(xy.y * 0.5));
}
`;

export const creatureFragment = /* glsl */ `
#if defined(INK_CREATURE) || defined(INK_EYES)
varying vec3 vCoat;
varying vec3 vCoatPosition;

vec4 inkFinish(vec3 n, vec3 light, float shade, float pigment, vec2 pane) {
  vec3 p = vCoatPosition;
  float rise = clamp(0.45 + 0.55*n.y, 0., 1.);
  float edge = 1.0 - smoothstep(0.02, 0.59, abs(n.z));
  float soft = smoothstep(-0.55, 0.9, dot(n,vec3(-.42,.73,.54)));
  float sun = smoothstep(0.14, 0.86, shade);
  float tilt = n.y - 0.24*n.x;
  float aa = min(0.4, fwidth(tilt));
  float streak = (1.0 - smoothstep(0.02, 0.16 + aa, abs(tilt - 0.53))) * (1.0 - 2.3*aa);
  float spec = pow(max(0., dot(n,normalize(light+vec3(0.,0.,1.01)))),30.);
  float kind;
  #ifdef INK_CREATURE
    kind = floor(pane.x+0.5);
  #else
    // Colour-code the imported creatures and their far instanced copies alike.
    kind = pane.y > 0.75 ? 1. : pigment == ${color('ink')}.0 ? 0. :
      pigment == ${color('teal')}.0 ? 3. : pigment == ${color('yellow')}.0 ? 4. :
      pigment == ${color('cream')}.0 ? 5. : 2.;
  #endif
  vec3 ink = mix(vec3(0.061,0.052,0.113),vec3(0.181,0.216,0.34),0.57*rise+0.43*soft);
  vec3 sheen = vec3(.35,.67,.92)*(0.18*edge*(0.36+0.64*rise) + 0.075*streak + 0.15*spec);
  vec3 dye = vCoat;
  if(kind==0.) {
    ink += sheen;
    #ifdef INK_CREATURE
      // Flashes retain the passed-in accent on the entire silhouette.
      if(pigment != ${color('ink')}.0) ink = mix(dye,vec3(1.),.12+.20*soft);
    #endif
  } else if(kind==1. || kind==7. || kind==8. || kind==12.) {
    // A limbal ring, vertical pupil, upper shadow and pin light. Work on
    // the eye ellipsoid itself so lashes and catchlights turn with the skull.
    vec3 core = mix(dye, vec3(1.), 0.08 + 0.26*soft);
    if(kind==7.) {
      vec2 at = p.xy;
      float w = min(.78, .68*length(fwidth(at)));
      float pupil = 1. - smoothstep(.84-w, 1.+w, length(at*vec2(5.6,1.36)));
      float rim = 1. - smoothstep(.64-.3*w, 1.02+.2*w, length(at));
      float catchLight = 1. - smoothstep(.11-w*.34,.19+w*.42,length((at-vec2(.20,.27))*vec2(1.7,.93)));
      core = mix(core,vec3(1.,.99,.91),.52*(1.-smoothstep(-.45,.40,at.y)));
      core = mix(ink*.63, core, .19+.81*rim);
      core = mix(core, vec3(.055,.023,.09),pupil);
      core = mix(core,vec3(1.),catchLight);
    }
    if(kind==8.) {
      float facet = clamp(.45 - .8*p.x + .5*p.y,.0,1.);
      core = mix(.47*dye, mix(dye,vec3(1.),.53), facet);
      core += vec3(.31,.28,.24)*spec;
    }
    if(kind==12.) core=vec3(.999,.973,.842);
    // Marks use their own RGB rather than turning whole teeth and brows white.
    return vec4(5. + core.r, core.gb, 1.);
  } else if(kind==4. || kind==10.) {
    vec3 brass = mix(vec3(.49,.222,.108),vec3(.989,.774,.395),.17+.54*rise+.29*soft);
    brass += vec3(.32,.27,.24)*(streak+.75*spec+.38*edge);
    if(kind==10.) {
      float tip=smoothstep(.32,.92,p.y);
      brass = mix(ink+sheen,brass,tip);
    }
    ink = brass;
  } else if (kind==5.) {
    ink=mix(vec3(.59,.36,.24),vec3(.998,.934,.753),.33+.34*soft+.33*rise);
  } else if(kind==6.) {
    ink=vec3(.048,.028,.089)+.20*sheen;
  } else {
    if(kind==3.) dye = vec3(.09,.54,.61);
    float strand = smoothstep(.02,.86,p.y);
    if (kind==9. || kind==11.) {
      // Overlapping vanes have a dark rachis and a thin brushed edge.
      float shaft=1.-smoothstep(.012,.072+fwidth(p.x),abs(p.x));
      float phase=60.*(p.y-.24*abs(p.x));
      float fine=(1.-smoothstep(.7,2.65,fwidth(phase)))*sin(phase);
      float blend=kind==9. ? .12+.88*strand : .03+.36*strand;
      ink=mix(ink,dye,blend)+sheen*.68;
      ink*=.97+.043*fine+.17*shaft;
    } else {
      ink=dye*(.67+.19*rise+.18*soft)+sheen*.61;
    }
  }
  return figureSample(.78*shade+.22*soft,ink,n,false);
}
#endif
`;
