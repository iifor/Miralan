import * as T from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GLTF } from '@/engine/render/gltf-loader';
import type { Look } from '@/content/characters';
import { heroClass, type HeroClass } from '@/content/player-model-roster';
import type { ResidentModel } from './resident-models';
import { DuoPreviewActor, isHeroAttack } from './duo-preview';
import { MotionBlend } from './motion-blend';
import { studioPortrait, studioSpirit } from '@/engine/render/duo-portrait';
import { duoFace } from './duo-face';

// Envelopes for a full attack cycle, in metres from the fitted rig. Keep the
// camera steady during release, allowing extra horizontal reach when turned.
const frames = {
  swordsman: { width: 3.0, side: 3.55, height: 2.12 },
  assassin: { width: 2.35, side: 2.75, height: 2.05 },
  archer: { width: 2.35, side: 2.35, height: 2.15 },
  mage: { width: 2.35, side: 3.7, height: 2.42 },
} satisfies Record<HeroClass, { width: number; side: number; height: number }>;

// The studio shares the loaded GLBs with the world, but owns its pose, dyes and lighting.
export class DuoStudio {
  private renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  private camera = new T.OrthographicCamera(-3, 3, 3, -3, .01, 60);
  private scene = new T.Scene();
  private model?: T.Object3D;
  private source?: GLTF;
  private mixer?: T.AnimationMixer;
  private action?: T.AnimationAction;
  private readonly blend = new MotionBlend();
  private hero?: DuoPreviewActor;
  private frameHeight = 0;
  private focusY = 0;
  private lastFloor = '';
  private face?: ReturnType<typeof duoFace>;
  private readonly portraits: T.MeshStandardMaterial[] = [];
  private size = 4.5;
  private target = 2;
  private zoom = 1;
  private ink = false;
  private width = 0;
  private height = 0;
  private ground = 0;
  private readonly contacts: { joint: T.Object3D; patch: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; rest: number }[] = [];
  private readonly sole = new T.PlaneGeometry();

  constructor() {
    this.renderer.setPixelRatio(Math.min(2, Math.max(1.25, window.devicePixelRatio)));
    this.renderer.domElement.className = 'portrait-canvas';
    this.scene.add(new T.HemisphereLight(0xfff8ee, 0xf1d7df, 1.81));
    const light = (strength: number, color: number, x: number, y: number, z: number) => {
      const lamp = new T.DirectionalLight(color, strength);
      lamp.position.set(x,y,z);
      this.scene.add(lamp);
    };
    light(2.11,0xfff1db,-4,7,4);
    light(2.71,0xffddad,3,4,-4);
    light(.41,0xb8e0ff,2,2,4);
  }

  mount(stage: HTMLElement, turn?: (delta: number) => void) {
    stage.append(this.renderer.domElement);
    this.lastFloor = '';
    if (!turn) return;
    let x = 0;
    stage.onpointerdown = e => {
      if (e.button !== 0) return;
      stage.setPointerCapture(e.pointerId);
      x = e.clientX;
    };
    stage.onpointermove = e => {
      if (!stage.hasPointerCapture(e.pointerId)) return;
      turn((e.clientX - x) * .012);
      x = e.clientX;
    };
    stage.ondblclick = () => { this.zoom = this.zoom === 1 ? 1.75 : 1; };
    stage.onwheel = e => {
      e.preventDefault();
      this.zoom = T.MathUtils.clamp(this.zoom * Math.exp(-e.deltaY * .001), 1, 2.2);
    };
  }

  show(source: GLTF, hero?: ResidentModel) {
    if (this.source === source) return;
    this.clear();
    this.source = source;
    this.ink = !hero;
    if (hero) {
      this.hero = new DuoPreviewActor(this.scene, source, hero, true);
      const actor = this.hero.actor;
      this.model = actor.root;
      // The actor owns a skeleton clone in source traversal order. Replace its
      // world shaders with studio materials while retaining the per-actor tints.
      const originals: T.Mesh[] = [];
      source.scene.traverse(node => { if (node instanceof T.Mesh) originals.push(node); });
      let index = 0;
      actor.model.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        node.material = originals[index++]!.material;
        const material = studioPortrait(node);
        if (material) this.portraits.push(material);
      });
    } else {
      this.model = clone(source.scene);
      this.mixer = new T.AnimationMixer(this.model);
      this.face = duoFace(this.model);
      this.model.traverse(node => {
        if (node instanceof T.Mesh) {
          const material = studioSpirit(node);
          if (material) this.portraits.push(material);
        }
      });
      this.play('Idle');
      this.mixer.update(0);
    }
    this.scene.add(this.model);
    this.model.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(this.model, true);
    this.ground = hero ? 0 : bounds.min.y;
    const names = hero ? ['Foot_L', 'Foot_R'] : ['ForeLPaw', 'ForeRPaw', 'HindLPaw', 'HindRPaw'];
    for (const name of names) {
      const joint = this.model.getObjectByName(name);
      if (!joint) continue;
      const patch = new T.Mesh(this.sole, new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { weight: { value: 1 } },
        vertexShader: `
          varying vec2 at;
          void main() {
            at = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec2 at;
          uniform float weight;
          void main() {
            float r = dot(at, at);
            gl_FragColor = vec4(0.13, 0.15, 0.19, weight * (0.38 * exp(-4.0*r) + 0.32 * exp(-17.0*r)));
          }`,
      }));
      this.contacts.push({ joint, patch, rest: joint.getWorldPosition(patch.position).y });
      this.scene.add(patch);
    }
    this.target = (bounds.min.y + bounds.max.y) / 2;
    this.size = (bounds.max.y - bounds.min.y) * (hero ? 1.12 : 1.29);
  }

  private play(name: string) {
    if (this.action?.getClip().name === name) return;
    const clip = this.source?.animations.find(c => c.name === name);
    if (!clip) return;
    const previous = this.action;
    this.action = this.mixer!.clipAction(clip);
    if (name === 'Death') {
      this.action.setLoop(T.LoopOnce, 1);
      this.action.clampWhenFinished = true;
    }
    this.blend.start(previous, this.action, 0.19);
  }

  draw(dt: number, name: string, turn: number, look?: Look, motion = 'idle', elapsed = 0) {
    const canvas = this.renderer.domElement, stage = canvas.parentElement;
    if (!stage) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (w !== this.width || h !== this.height) this.renderer.setSize(this.width=w,this.height=h,false);
    const job = look && heroClass(look);
    const angle = turn + (this.ink ? -.38 : job === 'archer' ? .48 : -.16);
    const attack = isHeroAttack(motion);
    if (this.hero && look) {
      this.hero.draw(look, motion, dt, elapsed, angle);
    } else if (this.ink) {
      this.play(name);
      this.blend.advance(dt);
      this.mixer?.update(dt);
      this.face?.(dt,name, this.action ? this.action.time / this.action.getClip().duration : 0);
      if (this.model) this.model.rotation.y = angle;
    }
    const moving = /Jump|Flying|Hover|Swim|Tread|Death|Roll|Defeat/.test(name);
    let span = this.ink ? 4.05 : 2.35;
    let size = this.size;
    if (job && attack) {
      const frame = frames[job];
      span = T.MathUtils.lerp(frame.width, frame.side, Math.abs(Math.sin(angle)));
      size = Math.max(size, frame.height);
    } else if (job === 'mage') {
      // The lotus finial is taller than either model's head, even at rest.
      size = Math.max(size, motion === 'run' || motion === 'native-Sprint' ? 2.25 : 2.11);
    }
    const height = Math.max(size * (moving ? 1.35 : 1), span * h/w) / this.zoom;
    const center = this.target + (size - this.size) / 2;
    // A wide silhouette is fitted to the width of the portrait. On a
    // very tall stage its paws no longer need to sit at the bottom edge.
    const resting = Math.min(height * .405, center + height * .055);
    const y = (this.ink && !moving && this.zoom === 1 ? resting : center)
      + Math.max(0, (this.size - height) * .43) + (/Jump|Flying|Hover/.test(name) ? .43 : 0);
    const cam = this.camera;
    const ease = this.frameHeight ? -Math.expm1(-13 * dt) : 1;
    this.frameHeight += (height - this.frameHeight) * ease;
    this.focusY += (y - this.focusY) * ease;
    cam.top = this.frameHeight/2; cam.bottom = -cam.top;
    cam.right = cam.top*w/h; cam.left = -cam.right;
    cam.position.set(0,this.focusY+.36,10);
    cam.lookAt(0,this.focusY,0);
    cam.updateProjectionMatrix();
    // Project the stage from the same ground plane even when a wide attack,
    // narrow window or zoom changes the orthographic framing.
    const floor = 50 + 100 * (this.focusY - this.ground) / this.frameHeight;
    const floorPosition = floor.toFixed(2) + '%';
    if (this.lastFloor !== floorPosition) {
      this.lastFloor = floorPosition;
      stage.parentElement?.style.setProperty('--studio-floor', floorPosition);
      stage.parentElement?.style.setProperty('--studio-ring', (1 - T.MathUtils.smoothstep(floor, 95, 101)).toFixed(2));
    }
    for (const { joint, patch, rest } of this.contacts) {
      joint.getWorldPosition(patch.position);
      const lift = T.MathUtils.smoothstep(patch.position.y - rest, 0, this.ink ? 0.45 : 0.28);
      const width = (this.ink ? 0.64 : 0.43) * (1 + lift * 0.45);
      patch.position.y = this.ground;
      patch.scale.set(width, width * 0.22, 1);
      patch.material.uniforms.weight!.value = 1 - lift;
    }
    this.renderer.render(this.scene,cam);
  }

  clear() {
    this.blend.clear();
    for (const { patch } of this.contacts) {
      patch.removeFromParent();
      patch.material.dispose();
    }
    this.contacts.length = 0;
    this.frameHeight = 0;
    this.mixer?.stopAllAction();
    this.model?.removeFromParent();
    if (this.hero) this.hero.dispose();
    else this.model?.traverse(node => { if (node instanceof T.SkinnedMesh) node.skeleton.dispose(); });
    for (const material of this.portraits) material.dispose();
    this.portraits.length = 0;
    this.hero = this.action = this.model = this.mixer = this.source = this.face = undefined;
    this.zoom = 1;
    this.renderer.clear();
  }

  dispose() {
    this.clear();
    this.sole.dispose();
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
