import { Matrix4, Quaternion, SkinnedMesh, Vector3, type Object3D, type Skeleton } from 'three';
import { handCurl, shaftSocket } from './hand-curl';
import type { Limb } from './duo-legs';
import { oarGrip, oarPin } from './rowing';

/** Socket inside a curled hand on either of the two native traveller rigs.
 * The oar is driven by the hull. Align the fingers with the shaft, then
 * solve for the wrist behind the handle, without stretching either bone. */
export class OarHand {
  private readonly sign: -1 | 1;
  private readonly fingers;
  private readonly offset = new Vector3();
  private readonly grip = new Vector3();
  private readonly channel = new Vector3();
  private readonly reach = new Vector3();
  private readonly normal = new Vector3();
  private readonly basis = new Matrix4();
  private readonly rest = new Quaternion();
  private readonly hand = new Quaternion();
  private readonly parent = new Quaternion();
  private held = false;

  constructor(
    private readonly root: Object3D,
    private readonly wrist: Object3D,
    left: boolean,
  ) {
    this.sign = left ? -1 : 1;
    const suffix = left ? 'L' : 'R';
    let skeleton: Skeleton | undefined;
    root.traverse((node) => {
      if (node instanceof SkinnedMesh && node.skeleton.bones.some((bone) => bone === wrist))
        skeleton = node.skeleton;
    });
    this.fingers = handCurl(wrist, suffix, skeleton, 'shaft');
    const palm = wrist.getObjectByName('IndexFinger1_' + suffix)!.position.y;
    shaftSocket(-this.sign, palm, this.offset, this.channel);
    this.frame(this.rest, this.offset);
    this.rest.invert();
    this.offset.multiply(wrist.getWorldScale(this.reach));
  }

  private frame(q: Quaternion, along: Vector3) {
    this.normal.crossVectors(this.channel, along).normalize();
    this.reach.crossVectors(this.normal, this.channel);
    q.setFromRotationMatrix(this.basis.makeBasis(this.channel, this.reach, this.normal));
  }
  restore() {
    if (!this.held) return;
    for (const finger of this.fingers) finger.joint.quaternion.copy(finger.saved);
    this.held = false;
  }
  hold(arm: Limb, phase: number) {
    const { root, grip, sign, channel, reach, hand, parent, wrist } = this;
    // Native models face +Z. The boat's pilot frame faces -Z.
    oarGrip(grip, sign, phase);
    // From the pin towards the thumb, turned half a turn about Y.
    oarPin(channel, sign).sub(grip).normalize();
    channel.y *= -1;
    grip.x *= -1;
    grip.z *= -1;
    this.frame(hand, reach.set(0, -0.37, 1));
    hand.multiply(this.rest).premultiply(root.getWorldQuaternion(parent));
    root.localToWorld(grip).sub(reach.copy(this.offset).applyQuaternion(hand));
    const elbow = reach.set(-sign * 0.59, -0.8, -0.12).applyQuaternion(parent);
    arm.align(grip, elbow);
    wrist.quaternion.copy(wrist.parent!.getWorldQuaternion(parent).invert()).multiply(hand);
    this.held = true;
    for (const finger of this.fingers) {
      finger.saved.copy(finger.joint.quaternion);
      finger.joint.quaternion.copy(finger.curl);
    }
  }
}
