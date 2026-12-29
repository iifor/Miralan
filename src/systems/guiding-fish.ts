import { Vector3 } from 'three';
import type { PhysicsWorld } from '@/engine/physics/world';
import type { Point } from '@/world/objectives';

/** Only shrink on arrival. A step around a corner can be much shorter
 * than the interaction radius even when the end of the walk is far away. */
export function fishScale(distance: number, corner: boolean) {
  if (distance < 0.12) return 0;
  return corner
    ? 0.77 + 0.12 * Math.min(distance / 3, 1)
    : 0.89 * Math.min(1, Math.max(0, (distance - 2.3) / 1.44));
}

export function intermediate(here: Point, next: Point, end: Point) {
  return (
    Math.hypot(end.x - here.x, end.z - here.z) > 3.7 && Math.hypot(next.x - end.x, next.z - end.z) > 1.25
  );
}

const ray = new Vector3(),
  raised = new Vector3();
type Occluders = Pick<PhysicsWorld, 'raycast'>;
export function inSight(world: Occluders, from: Vector3, at: Vector3) {
  const range = ray.subVectors(at, from).length();
  return !world.raycast(from, ray.normalize(), range);
}

/** A third-person camera can still be behind the eave when a walker
 * has already cleared the house. Let the fish wait on the near side
 * of the turn. Never render through a solid object or across the walker. */
export function meetAtCorner(world: Occluders, eye: Vector3, camera: Vector3 | undefined, aim: Vector3) {
  const offset = ray.subVectors(aim, eye).length();
  if (offset < 0.1) return false;
  const hit = world.raycast(eye, ray.normalize(), offset);
  if (hit) {
    if (hit.dist < 0.51) return false;
    aim.copy(eye).addScaledVector(ray, hit.dist - 0.36);
  }
  const lens = camera && camera.distanceToSquared(eye) <= 100 ? camera : undefined;
  const close = eye.distanceToSquared(aim) < 2.65;
  if (!close && (!lens || inSight(world, lens, aim))) return true;
  // Lift the fish clear of the head when it has to wait right at our
  // shoulder. Bound this search, even between two adjacent posts.
  for (let i = 0; i < 3; i++) {
    raised.lerpVectors(eye, aim, (close ? 1 : 0.76) * Math.pow(0.5, i));
    raised.y = Math.max(raised.y, eye.y + 0.55 + 0.12 * i);
    if (inSight(world, eye, raised) && (!lens || inSight(world, lens, raised))) {
      aim.copy(raised);
      return true;
    }
  }
  return false;
}
