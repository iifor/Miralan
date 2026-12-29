import { BufferAttribute, MeshStandardMaterial, Vector4, type Mesh, type Object3D } from 'three';

interface Swatch {
  kind: string;
  y: number;
  w: number;
  h: number;
}

// The 10.2% gutters are extruded on both sides by paintAtlas(). Match the
// gallery projection before skinning so facial expressions can slide a lid
// over the iris without squeezing the catchlights into horizontal streaks.
export function portraitScale(mesh: Mesh): number {
  const { atlas, eyeHeight } = mesh.userData;
  if (!Array.isArray(atlas) || !(eyeHeight > 0)) return 0;
  const iris = atlas.find((t: Swatch) => t.kind === 'lagoon' || t.kind === 'citrine');
  return iris ? (iris.h * 0.796 * 0.982) / eyeHeight : 0;
}

// Read the interpolated lid at draw time. A simulation tick can span
// several renders and consecutive wearers share one atlas and one shader.
interface EyePose {
  lids: Object3D;
  x: number;
  y: number;
}
export const eyePoses = new WeakMap<Object3D, EyePose>();
export function irisUniform(mesh: Mesh, spirit = false) {
  const iris: Swatch = mesh.userData.atlas.find((t: Swatch) =>
    spirit ? t.kind === 'spiritEye' : t.kind === 'lagoon' || t.kind === 'citrine');
  const value = new Vector4(0, 0, 0, iris.y + iris.h * (spirit ? 0.5 : 0.5 + 0.796 * 0.069));
  function read(object: Object3D) {
    const pose = eyePoses.get(object);
    const x = (pose?.x ?? 0) * iris.w * 0.796;
    const y = (pose?.y ?? 0) * iris.h * 0.796;
    const closure = pose ? 1 - pose.lids.scale.y : 0;
    if (value.x === x && value.y === y && value.z === closure) return false;
    value.set(x, y, closure, value.w);
    return true;
  }
  return { value, read };
}

export const irisProjection = /* glsl */ `
uniform float uIrisScale;
uniform vec4 uEyePose;
vec2 irisOffset(vec2 atlas, vec3 rest, inout vec3 posed, float finish) {
  bool lash = abs(finish - 0.72) < 0.006;
  if (!lash && finish <= 0.94) return vec2(0.);
  // Curve the aperture into the closed line in bind space. Ease the
  // correction before the eyelid joint approaches its minimum scale.
  float t = clamp((abs(rest.x) - 0.077) / 0.054, -1., 1.);
  float curl = (0.0097*t*t + 0.007*t - 0.0024);
  float shut = uEyePose.z;
  float span = max(0.149,1.-shut);
  posed.y += curl * shut / span;
  posed.z += 0.0019 * shut;
  if (lash) return vec2(0.);
  float morph = clamp((rest.y-posed.y)*uIrisScale,-0.033,0.033);
  // Project the dome through the open slit, including a lowered upper
  // eyelid. Compressing the UV island itself would flatten both highlights.
  float v = mix(atlas.y + morph, uEyePose.w, uEyePose.z);
  return vec2(0., v-atlas.y) + uEyePose.xy;
}
`;

// Return a display-space accent. Use the same lobe widths in the orthographic
// studio and perspective world, fading fine ribbons below a pixel.
export const portraitLight = /* glsl */ `
vec3 portraitAccent(vec3 rgb, vec3 n, vec3 lightDir, float kind, float lit, float wet, vec2 finish) {
  float tilt = n.y + 0.17*n.x - 0.18*lightDir.y;
  float aa = min(0.24, fwidth(tilt)*0.65);
  float rim = 1.0 - smoothstep(0.02,0.52,abs(n.z));
  float edge = rim * smoothstep(-0.62,0.78,n.y+0.57*n.x);
  float glint = 1.0-smoothstep(0.038,0.162+aa,abs(tilt-0.221));
  float thread = 1.0-smoothstep(0.03,0.29+aa,abs(tilt+0.05));
  float gloss = 1.0-smoothstep(0.29,0.87,finish.x);
  float key = 0.24+lit*0.76;
  float roll = (1.0-0.69*wet) * key * (1.0-2.25*aa);
  if (abs(kind-0.34)<0.012) {
    vec3 dye = mix(vec3(0.56,0.69,1.0),vec3(1.0,0.58,0.48),smoothstep(-0.05,0.15,rgb.r-rgb.b));
    return dye*((0.055+0.117*gloss)*glint*roll+0.068*edge);
  }
  if (kind<0.145) {
    vec3 threadColor = mix(rgb,vec3(1.0,0.84,0.62),0.34+finish.y*0.42);
    return threadColor*((0.036+gloss*0.119)*thread*roll+0.052*edge);
  }
  if (abs(kind-0.57)<0.015) {
    float halfDot = max(dot(n,normalize(lightDir+vec3(0.,0.,1.01))),0.);
    return vec3(1.0,0.88,0.62)*key*(0.20*pow(halfDot,42.0)+0.088*rim);
  }
  return vec3(0.);
}
`;

// The imported atlas stays shared. Only the studio's material and tint
// attribute belong to this copy of the rig.
export function studioPortrait(mesh: Mesh): MeshStandardMaterial | undefined {
  const scale = portraitScale(mesh);
  const source = mesh.material;
  if (
    !scale ||
    !(source instanceof MeshStandardMaterial) ||
    !source.map ||
    !mesh.geometry.hasAttribute('_inkweather')
  )
    return;
  const geometry = mesh.geometry;
  if (!geometry.hasAttribute('aCharacterTint')) {
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('aCharacterTint', new BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  }
  const mat = source.clone();
  const iris = irisUniform(mesh);
  mat.onBeforeRender = () => { iris.read(mesh); };
  mat.customProgramCacheKey = () => 'miralan-portrait-v10';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIrisScale = { value: scale };
    shader.uniforms.uEyePose = iris;
    const inputs = 'varying vec3 vDye; varying float vKind;\n';
    shader.vertexShader =
      inputs +
      'attribute vec4 _inkweather; attribute vec3 aCharacterTint;\n' +
      irisProjection +
      shader.vertexShader.replace(
        '#include <morphtarget_vertex>',
        `
        #include <morphtarget_vertex>
        vDye = aCharacterTint;
        vKind = _inkweather.w;
        vec2 offset = irisOffset(uv,position,transformed,vKind);
        vMapUv += offset;
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv += offset;
        #endif
      `,
      );
    shader.fragmentShader =
      inputs +
      portraitLight +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec3 dyed = clamp(sRGBTransferOETF(diffuseColor).rgb*vDye,0.0,1.0);
        diffuseColor.rgb = sRGBTransferEOTF(vec4(dyed,1.)).rgb;
        #include <color_fragment>
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        #if NUM_DIR_LIGHTS > 0
          vec3 keyDir = directionalLights[0].direction;
          float facing = dot(normal,keyDir);
          float skin = 1.-smoothstep(.008,.017,abs(vKind-.66));
          float wash = mix(smoothstep(-.08,.22,facing),smoothstep(-.42,.62,facing),skin);
          vec3 bounce = mix(vec3(.70,.74,.91),vec3(.99,.842,.861),skin);
          if (vKind < .67) {
            outgoingLight = mix(outgoingLight,diffuseColor.rgb,skin*.31);
            outgoingLight *= mix(bounce,vec3(1.014,1.014,1.032),wash);
          }
          vec3 accent = portraitAccent(dyed,normal,keyDir,vKind,wash,0.,vec2(roughnessFactor,metalnessFactor));
          vec3 display = sRGBTransferOETF(vec4(max(outgoingLight,vec3(0.)),1.)).rgb;
          outgoingLight = sRGBTransferEOTF(vec4(display+accent,1.)).rgb;
        #endif
        #include <opaque_fragment>
      `,
        );
  };
  mesh.material = mat;
  return mat;
}

// Ink companions keep their authored PBR finish in the turntable, including
// the packed emissive channel. Only the small painted iris island moves.
export function studioSpirit(mesh: Mesh): MeshStandardMaterial | undefined {
  const src = mesh.material;
  if (!(src instanceof MeshStandardMaterial) || !src.map || !mesh.geometry.hasAttribute('_inkweather') ||
    !mesh.userData.atlas?.some((tile: Swatch)=>tile.kind==='spiritEye')) return;
  const mat = src.clone();
  const iris = irisUniform(mesh, true);
  mat.onBeforeRender = () => { iris.read(mesh); };
  mat.customProgramCacheKey = () => 'miralan-spirit-eyes-1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uEyePose = iris;
    const varying = 'varying float vAperture;\n';
    shader.vertexShader = varying + 'attribute vec4 _inkweather; uniform vec4 uEyePose;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vAperture = 1.0;
        if (abs(_inkweather.w - .86) < .012) {
          vMapUv += uEyePose.xy;
          vMapUv.y = mix(vMapUv.y, uEyePose.w, uEyePose.z);
          vAperture = 1.0 - smoothstep(.784, .958, uEyePose.z);
          #ifdef USE_EMISSIVEMAP
            vEmissiveMapUv = vMapUv;
          #endif
        }
      `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight *= vAperture;
      #include <opaque_fragment>
    `);
  };
  mesh.material = mat;
  return mat;
}
