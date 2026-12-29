import * as THREE from 'three';

/** The paint pass reads fish pigment as (light, green, -2-red, blue).
 * Plain RGBA would be interpreted as a palette slot and a surface normal.
 * No alpha blending into encoded neighbours, even on the fine silk line. */
export function paperDye(kind: 'sail' | 'trim' | 'line') {
  return new THREE.ShaderMaterial({
    uniforms: { pattern: { value: null as THREE.Texture | null }, tint: { value: new THREE.Color(1, 1, 1) } },
    defines: kind === 'sail' ? { SAIL: 1 } : {},
    side: THREE.DoubleSide,
    vertexColors: kind !== 'line',
    vertexShader: `
      varying vec2 st;
      varying vec3 pigment;
      uniform vec3 tint;
      void main(){
        pigment=tint;
        #ifdef USE_COLOR
          pigment*=color;
        #endif
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec3 pigment;
      uniform sampler2D pattern;
      void main(){
        vec3 c=pigment;
        #ifdef SAIL
          vec4 silk=texture2D(pattern,st);
          if(silk.a<.48) discard;
          c*=silk.rgb;
        #endif
        gl_FragColor=vec4(.82,c.g,-2.-c.r,c.b);
      }`,
  });
}
