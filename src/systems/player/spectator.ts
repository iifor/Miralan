import * as THREE from 'three';
import { backpedaling } from '@/systems/figures/walk-heading';
import { PoseFrames } from './pose-frames';
import { PlayerResponse } from './player-response';
import {ConversationView} from './conversation';
import { WaterStudy } from './water-study';
import { ENEMIES, enemyIndex } from '@/content/enemies';
import { TUNING } from '@/content/tuning';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import { makeInkMaterial, NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import type { GameContext, System } from '@/game/types';
import { localInk } from '@/systems/figures/ink-transition';
import { FlightMotion } from '@/systems/figures/flight-motion';
import { kiteGrips } from '@/systems/figures/kite-grip';
import { strokeEmitter, swimPoseY } from '@/systems/figures/player-swim';
import { ACTION_SECONDS, PlayerFigures } from '@/systems/figures/player-figure';
import { windups } from '@/systems/tools/role-trigger';
import type { Gesture, HeldItem } from '@/world/net/protocol';
import type { ToolBelt } from '@/systems/tools/tool';
import type { PlayerSystem } from './player';
import { followOffset, playerAimPoint, recordReleaseSocket } from './aim-point';
import { humanCombatModel } from '@/content/player-model-roster';
import { roleMove } from '@/content/role-combat';

// Keep water framing at least three shoulder-camera lengths away. Otherwise
// bringing the camera over the swimmer can swing the view towards their feet.
const WATER_FOCUS_MIN = 12;
const SWIM_RECENTER_SECONDS = 0.32;
const BASE_FOLLOW_DISTANCE = 4;

export class PlayerFollowView implements System {
  readonly id = 'player-follow-view';
  readonly camera: THREE.PerspectiveCamera;
  readonly head = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly conversation=new ConversationView();
  private readonly study = new WaterStudy();
  private readonly viewRotation = new THREE.Euler();
  private readonly viewOrientation = new THREE.Quaternion();
  private readonly viewForward = new THREE.Vector3();
  private pendingLook?: { yaw: number; pitch: number };
  private freeLook = false;
  private readonly root = new THREE.Group();
  private readonly material = makeInkMaterial({ cloth: true });
  private readonly figures = new PlayerFigures(this.root, this.material);
  private readonly flight = new FlightMotion();
  private previousSpread = 0;
  private readonly tickEye = new THREE.Vector3();
  private readonly eyeOffset = new THREE.Vector3();
  private readonly focus = new THREE.Vector3();
  private inverseFocusDepth?: number;
  private readonly renderedFeet = new THREE.Vector3();
  private followFlight = false;
  private readonly release: (() => void)[];
  private distance = BASE_FOLLOW_DISTANCE;
  private insideBody = false;
  private readonly frames = new PoseFrames();
  private poseApplied = false;
  private readonly preparePose = (): void => {
    this.poseApplied = true;
    this.frames.apply(this.alpha);
  };
  private readonly response: PlayerResponse;
  private alpha = 1;
  private tracking = 0;
  private swimCamera = 0;
  private previousSwimCamera = 0;
  private lastFrame = 0;
  private walk = 0;
  private lastFeet?: THREE.Vector3;
  private gaitYaw?: number;
  private readonly onStroke: ReturnType<typeof strokeEmitter>;
  private dying = -1;
  private gesture: { kind: Gesture; variant?: import('@/content/role-combat').MoveVariant; item: HeldItem | null; elapsed: number; duration: number } | null = null;

  constructor(
    private readonly ctx: GameContext,
    private readonly player: PlayerSystem,
    private readonly belt: ToolBelt,
  ) {
    const eye = ctx.renderer.camera;
    this.camera = new THREE.PerspectiveCamera(62, eye.aspect, eye.near, eye.far);
    this.camera.layers.enable(NO_SHADOW_LAYER);
    this.root.name = 'local-player-body';
    this.root.visible = false;
    ctx.renderer.scene.add(this.root);
    this.onStroke = strokeEmitter(ctx);
    this.response = new PlayerResponse(ctx);
    this.release = [
      ctx.events.on('player:attack', ({role, seconds, variant}) => {
        if (role) this.gesture = { kind: 'attack', variant, item: null, elapsed: 0, duration: seconds };
      }),
      ctx.events.on('weapon:fired', () => this.animate('attack')),
      ctx.events.on('weapon:skill', () => this.animate('skill')),
    ];
  }

  private animate(kind: Gesture): void {
    const { item } = this.belt.inHand();
    const duration = item && ACTION_SECONDS[item]?.[kind];
    if (item && duration) this.gesture = { kind, item, duration, elapsed: 0 };
  }

  update(dt: number): void {
    const { ctx, player } = this;
    const { state, combat } = ctx;
    const physics = ctx.scenes.active.physics;
    const rest = player.restMotion;
    const transition = localInk.get(ctx);
    const kite = kiteGrips.get(ctx);
    const yaw = rest?.yaw ?? player.yaw;
    let pace = 0;
    let busy = false;
    const swim = player.waterMode === 'swimming';
    this.previousSwimCamera = this.swimCamera;
    const travel = dt / SWIM_RECENTER_SECONDS;
    this.swimCamera = THREE.MathUtils.clamp(this.swimCamera + (swim ? travel : -travel), 0, 1);
    if (swim || combat.infected || (this.gesture && (this.gesture.elapsed += dt) >= this.gesture.duration)) this.gesture = null;
    // The existing local bodies handle infection, standing aside and getting in and out of a rest pose.
    this.previousSpread = this.flight.blend;
    this.figures.begin();
    if (
      !state.observing &&
      !combat.infected &&
      !transition?.changing &&
      !player.resting &&
      !player.gettingUp &&
      !player.pilotBoat
    ) {
      const hands = this.belt.inHand();
      const dx = this.lastFeet ? player.position.x - this.lastFeet.x : 0;
      const dz = this.lastFeet ? player.position.z - this.lastFeet.z : 0;
      const distanceWalked = Math.hypot(dx, dz);
      const speed = dt > 0 && distanceWalked < (player.flying ? 20 : 2) ? distanceWalked / dt : 0;
      this.lastFeet ??= new THREE.Vector3();
      this.lastFeet.copy(player.position);
      const stride = Math.min(1.7, speed / TUNING.player.walkSpeed);
      busy = hands.aiming;
      this.walk += dt * (swim ? TUNING.player.swimStrokeRate : 6 * Math.min(1.5, stride));
      this.flight.update(dt, player.flying, yaw, player.speed, player.body.vel.y);
      this.dying = combat.alive ? -1 : Math.min(1, Math.max(0, this.dying) + dt / TUNING.combat.deathPause);
      const action = this.gesture;
      if (!swim && !player.flying && !player.gliding && !hands.aiming && !action && combat.alive)
        pace = THREE.MathUtils.smoothstep(speed, 0.6, TUNING.player.walkSpeed * 1.6);
      const prep = windups.get(ctx);
      const hero = humanCombatModel(player.currentLook);
      const role = (action || hands.aiming || prep) && hero;
      const backpedal = !!hero && !swim && !player.flying && !player.gliding &&
        dt > 0 && distanceWalked < 2 && backpedaling(yaw, dx / dt, dz / dt);
      // Per-axis acceleration briefly skews actual velocity on oblique camera headings.
      const straight = hero && (ctx.input.held('forward') || ctx.input.held('back')) &&
        !ctx.input.held('left') && !ctx.input.held('right');
      const move = role && !hands.item ? roleMove(role.key, prep?.variant ?? action?.variant) : undefined;
      if (kite) this.gaitYaw = kite.yaw;
      else if (swim) this.gaitYaw = player.walkYaw;
      else if (player.flying || player.gliding || hands.aiming || action || prep || backpedal || straight)
        this.gaitYaw = yaw;
      else if (speed > 0.12)
        this.gaitYaw = Math.atan2(-dx, -dz);
      else this.gaitYaw = player.walkYaw;
      this.figures.draw(player.currentLook, {
        ...player.position,
        y: swimPoseY(player.position.y, swim),
        ground: physics.ground ?? undefined,
        yaw: this.gaitYaw,
        pitch: player.pitch,
        aimTarget: action || hands.aiming || prep ? playerAimPoint(ctx, move?.kind === 'ranged' ? move.range : 45) : undefined,
        releaseSocket: role ? (node, drawHand) => recordReleaseSocket(ctx, role.key, node, drawHand) : undefined,
        walk: this.walk,
        groundSteps: player.groundSteps,
        stride, backpedal,
        groundSpeed: speed,
        air: !player.grounded && !swim,
        verticalSpeed: player.body.vel.y,
        glide: player.gliding,
        flight: this.flight,
        swim,
        onStroke: this.onStroke,
        hurt: 0,
        dying: this.dying,
        t: state.clock,
        held: kite ? null : action?.item ?? hands.item,
        kite,
        aim: Number(hands.aiming), prep,
        action: action && { kind: action.kind, variant: action.variant, t: action.elapsed / action.duration },
      }, this.head);
      this.head.y += 0.4;
    } else {
      if (state.observing) this.flight.update(dt, player.flying, yaw, player.speed, player.body.vel.y);
      else this.flight.reset();
      this.lastFeet = undefined;
      if (!combat.infected && (rest || player.pilotBoat) && player.restHead) {
        this.head.copy(player.restHead);
        this.head.y += 0.4;
      } else {
        this.head.copy(player.position);
        this.head.y += (combat.infected && transition
          ? ENEMIES[enemyIndex(transition.model)]!.height : TUNING.player.height) + 0.35;
      }
    }
    // Dolly out on acceleration and settle on stopping without changing FOV or input rotation.
    this.tracking = THREE.MathUtils.damp(this.tracking, pace, pace > this.tracking ? 4 : 6, dt);

    this.figures.end();
    const gesture = this.gesture;
    const motion = (combat.infected && transition?.localAction) ||
      (gesture ? gesture.variant ?? gesture.kind : windups.has(ctx) ? 'windup' : '');
    const action = motion && player.groundSteps?.moving ? motion + '-moving' : motion;
    this.response.update(dt, busy || !!motion || !!transition?.changing, this.lastFeet ? this.gaitYaw : undefined);
    this.followFlight = player.flying && !busy && !motion;
    this.freeLook = combat.alive && !busy && !motion && !transition?.changing &&
      !player.resting && !player.gettingUp && !player.pilotBoat;
    this.tickEye.copy(ctx.renderer.camera.position);
    const flightSpeed = player.flying ? Math.hypot(player.speed, player.body.vel.y) : 0;
    this.frames.capture(this.root, transition?.localBody, player.position, action, dt, this.response, flightSpeed);
  }

  interpolate(alpha: number): void {
    this.alpha = alpha;
    this.pendingLook = this.freeLook && !this.ctx.input.suspended ? this.ctx.input.peekLook() : undefined;
  }

  render(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const { renderer, scenes } = this.ctx;
    const eye = renderer.camera;
    const camera = this.camera;
    this.study.update(this.ctx, dt, this.freeLook || !!this.player.pilotBoat);
    const fov = eye.fov * (1 - 0.68 * this.study.blend);
    if (camera.aspect !== eye.aspect || camera.fov !== fov || camera.near !== eye.near) {
      camera.aspect = eye.aspect;
      camera.fov = fov;
      camera.near = eye.near;
      camera.updateProjectionMatrix();
    }
    // Follow the interpolated eye; game interactions continue to originate at the actor.
    const physics = scenes.active.physics;
    const model = this.ctx.combat.infected ? localInk.get(this.ctx)?.model : this.player.currentLook?.character;
    // The over-shoulder offset makes a straight crawl look diagonal. Ease the
    // view onto the swimmer's centre line, leaving some room for the wake.
    followOffset(this.direction, model);
    this.direction.z += 0.52 * this.tracking;
    this.direction.y += 0.13 * this.tracking;
    this.direction.x *= 1.0 - 0.24 * this.tracking;
    // Ease both ends of the shoulder shift. Starting at full lateral speed
    // as the feet touch bottom jerks the horizon against a nearby bank.
    const phase = THREE.MathUtils.lerp(this.previousSwimCamera, this.swimCamera, this.alpha);
    const swim = THREE.MathUtils.smoothstep(phase, 0, 1);
    this.direction.x *= 1 - swim;
    this.direction.z += 0.45 * swim;
    const flight = THREE.MathUtils.lerp(this.previousSpread, this.flight.blend, this.alpha);
    const spread = THREE.MathUtils.smoothstep(flight, 0, 1);
    this.direction.x *= 1 - spread;
    this.direction.z = THREE.MathUtils.lerp(this.direction.z, Math.max(5.1, 3.7 / camera.aspect), spread);
    this.direction.y = THREE.MathUtils.lerp(this.direction.y, -0.12, spread);
    // On a zero-tick frame use the entire pending delta relative to the last simulated eye.
    // Never write back to the actor, the shared aim sample or the input accumulator.
    const look = this.pendingLook;
    if (look) {
      this.viewRotation.copy(eye.rotation);
      this.viewRotation.y += look.yaw;
      this.viewRotation.x += THREE.MathUtils.clamp(this.player.pitch + look.pitch, -1.5, 1.5) - this.player.pitch;
      this.viewOrientation.setFromEuler(this.viewRotation);
      this.viewForward.set(0, 0, -1).applyQuaternion(this.viewOrientation);
    }
    this.direction.applyQuaternion(look ? this.viewOrientation : eye.quaternion);
    this.direction.y += this.study.blend * 1.8;
    this.conversation.place(this.ctx,eye.position,this.direction,dt,this.freeLook&&!look);
    const reach = this.direction.length();
    this.direction.divideScalar(reach);
    const halfHeight = camera.near * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const clearance = Math.hypot(camera.near, halfHeight, halfHeight * camera.aspect) + 0.05;
    const travel = physics.cameraTravel(eye.position, this.direction, reach, clearance);
    this.distance = Math.min(travel, THREE.MathUtils.damp(this.distance, travel, 9, dt));
    camera.position.copy(eye.position).addScaledVector(this.direction, this.distance);
    // A fast lateral flight or the first step onto a bank moves the eye
    // appreciably in one tick. Interpolate its free-look target in sync.
    const offset = this.eyeOffset.setScalar(0);
    const followSwim = swim > 0 && this.freeLook && !this.player.flying;
    if (this.alpha < 1 && (this.player.flying || followSwim)) {
      offset.subVectors(eye.position, this.tickEye);
      if (followSwim) offset.multiplyScalar(swim);
    }
    if (look) {
      const distance = this.ctx.combat.aimDistance(this.player.eye, this.viewForward, 45);
      this.focus.copy(this.player.eye).addScaledVector(this.viewForward, distance);
    } else this.focus.copy(playerAimPoint(this.ctx));
    // A slight turn can move the ray from a submerged shelf to the far bank
    // in one frame. Frame the visible surface during free look. Keep the
    // original shared hit point for aiming, attacks and interactions.
    this.frameFocus(dt);
    if (this.followFlight || followSwim) this.focus.add(offset);
    this.conversation.frame(camera.position,this.focus);
    if (this.study.blend) this.focus.lerp(this.study.target, this.study.blend);
    camera.lookAt(this.focus);
    // Wall collision can push the lens down into the torso when looking up.
    // Measure to the whole body axis, with hysteresis as the camera pulls out.
    const feet = this.renderedFeet.copy(this.player.position).add(offset);
    const at = camera.position;
    const gap = Math.hypot(at.x - feet.x, at.z - feet.z,
      at.y - THREE.MathUtils.clamp(at.y, feet.y, feet.y + TUNING.player.height));
    this.insideBody = Math.min(this.distance, gap) < clearance + (this.insideBody ? 1.02 : 0.8);
    const alternate = localInk.get(this.ctx)?.localBody;
    const hideAlternate = this.insideBody && alternate?.visible;
    if (hideAlternate) alternate.visible = false;
    this.root.visible = !this.insideBody;
    try {
      this.ctx.renderer.renderFrame(this.player.position, this.camera, this.insideBody ? undefined : this.preparePose);
    } finally {
      if (this.poseApplied) {
        this.poseApplied = false;
        this.frames.restore();
      }
      if (hideAlternate) alternate.visible = true;
      this.root.visible = false;
    }
  }

  private frameFocus(dt: number): void {
    const previous = this.inverseFocusDepth;
    this.inverseFocusDepth = undefined;
    if (!this.freeLook || this.ctx.scenes.active.ref.kind !== 'wild') return;
    const { eye } = this.player;
    const distance = this.focus.distanceTo(eye);
    if (eye.y > WATER_LEVEL && this.focus.y < WATER_LEVEL) {
      if (distance > WATER_FOCUS_MIN) {
        const fraction = (WATER_LEVEL - this.focus.y) / (eye.y - this.focus.y);
        this.focus.lerp(eye, Math.min(fraction, 1 - WATER_FOCUS_MIN / distance));
      }
      return;
    }
    if (this.player.flying || this.player.waterMode !== 'dry' || distance < 1e-4) return;
    // The shoulder's parallax scales with inverse depth. Ease only that
    // scalar across tree silhouettes, never the direction of a mouse turn.
    const depth = 1 / (distance + BASE_FOLLOW_DISTANCE);
    this.inverseFocusDepth = THREE.MathUtils.damp(previous ?? depth, depth, 7, dt);
    const framed = 1 / this.inverseFocusDepth - BASE_FOLLOW_DISTANCE;
    this.focus.lerp(eye, 1 - framed / distance);
  }

  dispose(): void {
    for (const release of this.release) release();
    this.response.dispose();
    this.root.removeFromParent();
    this.figures.dispose();
    this.material.dispose();
  }
}
