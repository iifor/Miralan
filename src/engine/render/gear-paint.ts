// The rails share their vertex colours with the studio. Local coordinates
// allow wrap and inlay to follow a moving wrist without screen-space noise.
export const gearVertex = /* glsl */ `
#ifdef HERO_GEAR
varying vec3 vGearColor;
#endif
`;

export const gearFragment = /* glsl */ `
#ifdef HERO_GEAR
varying vec3 vGearColor;
float incise(float distance, float width) {
  float pixel = max(.0001,.67*fwidth(distance));
  return (1.-smoothstep(width-pixel,width+pixel,abs(distance))) *
         (1.-smoothstep(width,5.*width,pixel));
}
vec4 gearSample(float shade, vec3 n, vec3 p, vec2 rail, vec3 light) {
  float side = abs(rail.x);
  float kind = floor(rail.y + .5);
  float slope = .51*n.x+.87*n.y;
  float line = slope + .068*sin(13.*p.y);
  float metallic = .31*incise(line-.48,.146) + .18*incise(line+.51,.088);
  float soft = smoothstep(-.71,.76,slope);
  float spec = pow(max(dot(n,normalize(light+vec3(0.,0.,1.01))),0.),38.);
  vec3 c = sRGBTransferOETF(vec4(vGearColor,1.)).rgb;
  vec3 gold = vec3(.994,.825,.465);
  if(kind==1.){
    // The narrow cloth grip has a binding and a return strand.
    float t = p.y*72.;
    float k = dot(p.xz,vec2(58.,-8.));
    float seam = .53*incise(sin(3.142*(t+k)),.26)+.37*incise(sin(3.142*(t-k)),.28);
    c = mix(c,vec3(.751,.415,.225),seam);
    c += spec*.131;
  } else if(kind==2.) {
    // The core of the blade remains dark on the oblique side. A chain
    // of open lozenges leads the eye to the base of the central ridge.
    float y = p.y-.171;
    float d = abs(fract(y*10.6)-.5);
    float inlay = incise(d*1.43 + side - .461,.056) * (1.-smoothstep(.056,.393,y));
    float groove = incise(side-.64,.043);
    float highlight = incise(p.y+.063*rail.x-.4-.34*slope,.034);
    c *= .65+.26*soft+.17*sin(11.*p.y+.31*rail.x);
    c = mix(c,vec3(.838,.971,1.),.64*groove+.182*highlight);
    c = mix(c,gold,clamp(.84*inlay+.8*incise(side,.046),0.,1.));
    c += vec3(.318,.526,.562)*(metallic+.51*spec);
  } else if(kind==3.) {
    float hairline = incise(side-.57,.059);
    float spine = incise(side,.097);
    c *= .621+.337*soft+.08*sin(p.y*26.);
    c = mix(c,gold,.63*hairline+.22*spine);
    c += vec3(.79,.773,.697)*(.43*spec+metallic);
  } else if(kind==4.) {
    c *= .71+.46*soft;
    c += vec3(1.,.86,.63)*(.58*spec+metallic);
    shade = .204+.774*shade;
  } else if(kind==5.) {
    c *= .62+.47*soft;
    c += vec3(.991,.92,.832)*(.31*spec+.747*metallic);
    shade = .387+.572*shade;
  } else if(kind==6.) {
    float y = p.y*13.83;
    float thread = incise(sin(3.142*y + .47*p.x*60.),.172);
    float pair = incise(sin(3.142*y + .47*p.x*60.-.37),.079);
    c = mix(c,gold,thread*.58+pair*.91);
    c += metallic*.78;
  }
  return figureSample(shade,c,n,false);
}
#endif
`;
