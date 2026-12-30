import * as THREE from 'three';
import { disposeTree, releaseTreeBuffers } from '@/engine/resources';
import { shared } from '@/engine/render/ink-material';
import { OVERLAY_DEPTH } from '@/engine/render/precipitation';

const scene = new THREE.Scene();
const beacons = new Set<LandmarkBeacon>();
const depth = {
  uDepth: { value: null as THREE.Texture | null },
  uRes: { value: new THREE.Vector2() },
  uNear: { value: 0.08 }, uFar: { value: 500 },
  uReversedDepth: shared.uReversedDepth,
  uPlanetBend: shared.uPlanetBend,
  uTime: shared.uTime,
};

/** Only visits loaded landmarks, never traverses the entire world a second time. */
export function renderLandmarkBeacons(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera,
  texture: THREE.Texture): void {
  if (!beacons.size) return;
  depth.uDepth.value = texture;
  const target = renderer.getRenderTarget();
  if (target) depth.uRes.value.set(target.width, target.height);
  else renderer.getDrawingBufferSize(depth.uRes.value);
  depth.uNear.value = camera.near;
  depth.uFar.value = camera.far;
  for (const beacon of beacons) beacon.sync();
  renderer.render(scene, camera);
}

/** Unlit landmarks, composited after painting with terrain occlusion. */
export class LandmarkBeacon {
  // Keep a reference for each renderer: disposing the last beacon must not release
  // its programs and make the next streamed landmark compile during gameplay.
  private static readonly warmups = new WeakMap<THREE.WebGLRenderer, LandmarkBeacon>();
  static dropFrames(renderer: THREE.WebGLRenderer): void {
    this.warmups.delete(renderer);
    releaseTreeBuffers(scene);
  }
  readonly root = new THREE.Group();
  private readonly visual = new THREE.Group();
  private readonly tint = { value: new THREE.Color() };
  private readonly gem: THREE.Mesh;
  private ink: boolean | undefined;

  /** Prepare both overlay programs and their first draw while the loading screen is up. */
  static async prepare(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    texture: THREE.Texture,
  ): Promise<void> {
    if (this.warmups.has(renderer)) return;
    const probe = new LandmarkBeacon();
    beacons.delete(probe);
    const warmScene = new THREE.Scene();
    warmScene.add(probe.visual);
    camera.updateWorldMatrix(true, false);
    probe.visual.matrix
      .copy(camera.matrixWorld)
      .multiply(new THREE.Matrix4().makeTranslation(0, -4, -12));
    for (const child of probe.visual.children) child.frustumCulled = false;
    depth.uDepth.value = texture;
    const target = renderer.getRenderTarget();
    if (target) depth.uRes.value.set(target.width, target.height);
    else renderer.getDrawingBufferSize(depth.uRes.value);
    depth.uNear.value = camera.near;
    depth.uFar.value = camera.far;
    try {
      await renderer.compileAsync(warmScene, camera);
      renderer.render(warmScene, camera);
      this.warmups.set(renderer, probe);
    } finally {
      probe.visual.removeFromParent();
      for (const child of probe.visual.children) {
        const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        mesh.geometry.dispose();
        if (!this.warmups.has(renderer)) mesh.material.dispose();
      }
    }
  }

  constructor() {
    this.root.name = 'landmark-beacon';
    const material = (beam: boolean) => new THREE.ShaderMaterial({
      uniforms: { ...depth, tint: this.tint },
      defines: beam ? { COLUMN: 1 } : {},
      vertexShader: /* glsl */ `
        uniform float uPlanetBend;
        #ifdef COLUMN
          varying vec2 vUv;
          varying float vFar;
        #else
          varying vec3 vFacet, vAxis;
        #endif
        varying float vDepth;
        void main() {
          // Let Three subtract the camera origin in double precision. Forming
          // world coordinates here makes the small gemstone jitter miles away.
          #ifdef COLUMN
            vec4 view = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
            view.x += position.x * length(modelMatrix[0].xyz);
            vUv = uv;
            float distanceToBase = length((modelViewMatrix * vec4(0.0, -11.0, 0.0, 1.0)).xyz);
            vFar = smoothstep(12.0, 64.0, distanceToBase);
          #else
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            vFacet = normalize(transpose(mat3(viewMatrix)) * normalMatrix * normal);
            vAxis = position / 0.3;
          #endif
          vec2 offset = (transpose(mat3(viewMatrix)) * view.xyz).xz;
          view.xyz -= viewMatrix[1].xyz * (dot(offset, offset) * uPlanetBend);
          vDepth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `${OVERLAY_DEPTH}
        uniform vec3 tint;
        uniform float uTime;
        #ifdef COLUMN
          varying vec2 vUv;
          varying float vFar;
        #else
          varying vec3 vFacet, vAxis;
        #endif
        void main() {
          float breathe = 0.86 + 0.14 * sin(uTime * 1.4);
          #ifdef COLUMN
            // Long enough to guide the traveller across the plain, but up
            // close each trail resolves into one small, rising point of light.
            float light = 0.0;
            float pixel = fwidth(vUv.x);
            for (int i = 0; i < 10; i++) {
              float seed = float(i);
              float rate = 0.065 + fract(seed * 0.37) * 0.055;
              float phase = fract(seed * 0.193 + 0.11);
              float head = fract(uTime * rate + phase) * 1.55 - 0.08;
              float behind = head - vUv.y;
              float trail = (0.24 + fract(seed * 0.61) * 0.20) * mix(0.15, 1.0, vFar);
              float tail = 1.0 - smoothstep(0.0, trail, behind);
              float tip = smoothstep(-0.004, 0.005 + 0.008 * vFar, behind);
              float lane = 0.16 + 0.68 * fract(seed * 0.417 + 0.07);
              float sway = sin(vUv.y * 12.0 + seed * 2.1 + uTime * (0.35 + fract(seed * 0.29) * 0.25));
              float center = lane + sway * mix(0.072, 0.032, vFar);
              float width = mix(0.003 + 0.0035 * tail, 0.0085 + 0.012 * tail, vFar);
              float d = (vUv.x - center) / max(width, 0.55 * pixel);
              float core = exp(-d * d * 1.35);
              float halo = exp(-d * d * 0.085) * 0.29;
              light += (core + halo) * tail * tip;
            }
            float cx = (vUv.x - 0.5) * 2.0;
            float y = vUv.y * 22.0;
            float rise = 1.0 - smoothstep(1.2, 6.8, y);
            if (y < 4.5 && vFar < 1.0) {
              // A few embers rise continuously out of the plinth. Their
              // centres stay within each drifting cell so no spark wraps in view.
              vec2 grid = vec2(vUv.x * 5.0, y * 0.75 - uTime * 0.43);
              grid.y += fract(floor(grid.x) * 0.73);
              float phase = dot(floor(grid), vec2(4.39, 2.08));
              vec2 local = fract(grid) - 0.5 - vec2(0.24 * sin(phase + uTime), 0.21 * cos(phase));
              local *= vec2(0.88, 1.13);
              float radius = 0.018 + min(0.013, pixel * 1.4);
              float d2 = dot(local, local) / (radius * radius);
              float mote = exp(-d2) + 0.2 * exp(-d2 * 0.11);
              light += mote * (1.0 - vFar) * (1.0 - smoothstep(1.0, 4.5, y)) * (0.75 + 0.44 * sin(phase));
            }
            float aura = exp(-cx * cx * 7.5) * (0.16 + 0.06 * sin(vUv.y * 8.0 - uTime * 1.5));
            float gemY = 2.0 + sin(uTime * 1.2) * 0.15;
            float pool = 0.24 * exp(-cx * cx * 2.4 - y * 1.4);
            float glow = 0.33 * exp(-cx * cx * 14.0 - (y - gemY) * (y - gemY) * 3.3);
            float vFade = smoothstep(0.0, 0.014, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
            float strength = mix(0.12 + 0.56 * rise, 0.92, vFar);
            float ambient = mix(glow + pool + aura * 0.37, aura, vFar);
            float alpha = min(0.95, light * strength + breathe * ambient) * vFade;
            vec3 col = mix(tint, vec3(1.0), min(0.68, light * 0.45));
          #else
            // Each face of the octahedron has three local coordinates adding
            // up to one. A thin bevel follows all twelve edges as it turns.
            vec3 triangle = abs(vAxis);
            float edge = min(min(triangle.x, triangle.y), triangle.z);
            float rim = 1.0 - smoothstep(0.0, 0.045 + min(0.09, fwidth(edge)), edge);
            float light = 0.5 + 0.5 * dot(vFacet, normalize(vec3(-0.48, 0.8, 0.34)));
            vec3 col = tint * (0.59 + 0.58 * light);
            col = mix(col, vec3(1.0, 0.98, 0.93), 0.58 * pow(light, 4.0) + 0.41 * rim);
            float alpha = 0.84 + 0.14 * breathe;
          #endif
          alpha *= visible();
          if (alpha < 0.003) discard;
          gl_FragColor = vec4(col, alpha);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
      side: beam ? THREE.DoubleSide : THREE.FrontSide,
      blending: THREE.NormalBlending, toneMapped: false,
    });
    const column = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 22), material(true));
    column.position.y = 11;
    const emblem = material(false);
    const gem = this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), emblem);
    gem.position.y = 2;
    this.visual.add(column, gem);
    this.visual.matrixAutoUpdate = false;
    scene.add(this.visual);
    beacons.add(this);
    this.setInk(false);
  }

  setInk(ink: boolean): void {
    if (this.ink === ink) return;
    this.ink = ink;
    this.tint.value.setHex(ink ? 0xbb74ff : 0xffdf91);
    this.root.userData.faction = ink ? 'ink' : 'villager';
  }

  /** At the destination the court itself takes over from its distant marker. */
  approach(distance: number): void {
    const scale = THREE.MathUtils.smoothstep(distance, 2.65, 5);
    this.gem.visible = scale > 0.01;
    this.gem.scale.setScalar(scale);
  }

  sync(): void {
    let shown = true, attached = false;
    for (let node: THREE.Object3D | null = this.root; node; node = node.parent) {
      if (!node.visible) shown = false;
      if ((node as THREE.Scene).isScene) attached = true;
    }
    shown &&= attached;
    this.visual.visible = shown;
    if (shown) {
      const t = shared.uTime.value;
      this.gem.position.y = 2 + Math.sin(t * 1.2) * 0.15;
      this.gem.rotation.set(Math.sin(t * 0.6) * 0.14, t * 0.45, 0);
      this.root.updateWorldMatrix(true, false);
      this.visual.matrix.copy(this.root.matrixWorld);
      this.visual.matrixWorldNeedsUpdate = true;
    }
  }

  dispose(): void {
    beacons.delete(this);
    disposeTree(this.visual);
    this.root.removeFromParent();
  }
}
