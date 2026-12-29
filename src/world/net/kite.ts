/** One optional, display-only sample attached to movement. Metres, radians,
 * seconds. A tuple keeps the cost low at 20 Hz. No record, reward or target
 * is carried in either direction, nor is the sample written to a save. */
export type KiteMotion = readonly [
  face: number,
  yaw: number,
  crosswind: number,
  speed: number,
  age: number,
  height: number,
  tension: number,
  flight: 0 | 1 | 2,
  eye: number,
];

const limits = [
  [0, 3],
  [-3.142, 3.142],
  [-0.77, 0.77],
  [0, 64],
  [0, 1e8],
  [0, 1.2],
  [0, 1],
  [0, 2],
  [0, 8],
] as const;

export function validKiteMotion(value: unknown): value is KiteMotion {
  return (
    Array.isArray(value) &&
    value.length === limits.length &&
    Number.isInteger(value[0]) &&
    Number.isInteger(value[7]) &&
    limits.every(([a, b], i) => Number.isFinite(value[i]) && value[i] >= a && value[i] <= b)
  );
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function turnKite(kite: KiteMotion, angle: number): KiteMotion {
  const [face, yaw, ...thread] = kite;
  return [face, turn(yaw + angle), ...thread];
}

/** The camera can turn freely. Only interpolate angles of the same flight. */
export function blendKite(a: KiteMotion | undefined, b: KiteMotion, k: number): KiteMotion {
  if (!a || a[0] !== b[0] || a[4] > b[4]) return b;
  const lerp = (i: number) => a[i]! + (b[i]! - a[i]!) * k;
  return [b[0], turn(a[1] + turn(b[1] - a[1]) * k), b[2], b[3], lerp(4), lerp(5), lerp(6), b[7], lerp(8)];
}
