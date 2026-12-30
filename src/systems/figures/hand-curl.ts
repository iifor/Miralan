import * as T from 'three';
// Bend and slight sideways convergence, fitted to the contact arc at
// each finger. The little finger starts farther back on the hand.
const knuckles = [
  [0.628, 1.004, 0.62, -0.008],
  [0.766, 1.085, 0.62, 0],
  [0.723, 0.857, 0.525, 0.014],
  [0.472, 0.254, 0.59, 0.021],
] as const;

export interface FingerCurl {
  joint: T.Object3D;
  saved: T.Quaternion;
  curl: T.Quaternion;
}

/** The centre and direction of a round shaft inside the native rig's
 * closed fingers. The thumb points along the channel. Left is +X. */
export function shaftSocket(side: number, palm: number, centre: T.Vector3, channel: T.Vector3) {
  centre.set(side * 0.024 * palm, 0.945 * palm, -0.331 * palm);
  channel.set(side, 0.186, 0.193).normalize();
}

export function handCurl(
  hand: T.Object3D,
  suffix: 'R' | 'L',
  skeleton: T.Skeleton | undefined,
  hold: 'shaft' | 'bobbin' | 'line',
) {
  const sign = suffix === 'R' ? 1 : -1;
  const fingers: FingerCurl[] = [];
  // Derive the local bind rotation once. The current clip may already
  // be making a fist when a weapon appears.
  const neutral = (joint: T.Object3D) => {
    const index = skeleton?.bones.indexOf(joint as T.Bone);
    const parent = skeleton?.bones.indexOf(joint.parent as T.Bone);
    if (!skeleton || index === undefined || index < 0 || parent === undefined || parent < 0)
      return joint.quaternion.clone();
    const bind = skeleton.boneInverses[index]!.clone().invert().premultiply(skeleton.boneInverses[parent]!);
    return new T.Quaternion().setFromRotationMatrix(bind.extractRotation(bind)).normalize();
  };
  for (const [n, name] of ['Index', 'Middle', 'Ring', 'Little', 'Thumb'].entries()) {
    for (let i = 0; i < 3; i++) {
      const joint = hand.getObjectByName(name + 'Finger' + (i + 1) + '_' + suffix);
      if (!joint) continue;
      const turn =
        name === 'Thumb'
          ? new T.Euler(0, sign * [-0.362, -0.645, -0.38][i]!, sign * [0.583, -0.051, 0][i]!)
          : new T.Euler(0, sign * knuckles[n]![3], sign * knuckles[n]![i]!);
      // A line is pinched between thumb and index. A bobbin needs room
      // for the hub. A full weapon grip keeps the measured contact arc.
      const amount =
        hold === 'shaft' ? 1 : hold === 'bobbin' ? 0.79 : name === 'Index' || name === 'Thumb' ? 0.91 : 0.52;
      const q = new T.Quaternion().setFromEuler(turn);
      if (amount !== 1) q.slerp(new T.Quaternion(), 1 - amount);
      fingers.push({ joint, saved: new T.Quaternion(), curl: neutral(joint).multiply(q) });
    }
  }
  return fingers;
}
