import * as THREE from "three";

/**
 * Joint angles in degrees, applied as Rz · Ry · Rx in each bone's own space.
 * Bind pose: standing, arms down, facing +z. The left side is +x.
 *
 * Shoulder: x swings the arm (negative = forward), z lifts it outward,
 * y twists it, which decides where a bent elbow points.
 */
type Angles = [number, number, number];
export type Pose = Record<string, Angles>;

const both = (bone: string, a: Angles): Pose => ({ [`${bone}L`]: a, [`${bone}R`]: [a[0], -a[1], -a[2]] });

export const POSES: Record<string, Pose> = {
  stand: { ...both("shoulder", [2, 0, 9]), ...both("elbow", [-14, 0, 0]), ...both("hand", [0, 0, -4]), ...both("hip", [0, 0, 2]), ...both("knee", [3, 0, 0]) },
  float: {
    spine: [4, 0, 0], chest: [-4, 0, 2], head: [6, 0, 0],
    shoulderL: [-8, 62, 66], elbowL: [-62, 0, 0], handL: [-14, 0, 8],
    shoulderR: [-10, -58, -60], elbowR: [-74, 0, 0], handR: [-10, 0, -10],
    hipL: [-16, 0, 7], kneeL: [28, 0, 0], footL: [26, 0, 0],
    hipR: [-34, 0, -9], kneeR: [58, 0, 0], footR: [24, 0, 0],
  },
  open: {
    spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-4, 0, 0],
    shoulderL: [-6, 40, 84], elbowL: [-34, 0, 0], handL: [-6, 0, 6],
    shoulderR: [-4, -44, -80], elbowR: [-40, 0, 0], handR: [-8, 0, -6],
    hipL: [-10, 0, 9], kneeL: [22, 0, 0], footL: [28, 0, 0],
    hipR: [-22, 0, -8], kneeR: [44, 0, 0], footR: [26, 0, 0],
  },
  gather: {
    spine: [14, 6, 0], chest: [10, 8, 0], head: [16, 10, 0],
    shoulderL: [-52, 20, 26], elbowL: [-88, 0, 0], handL: [-12, 0, 0],
    shoulderR: [-60, -24, -22], elbowR: [-96, 0, 0], handR: [-10, 0, 0],
    hipL: [-34, 0, 5], kneeL: [48, 0, 0], footL: [20, 0, 0],
    hipR: [-12, 0, -6], kneeR: [36, 0, 0], footR: [28, 0, 0],
  },
  drift: {
    spine: [-6, 0, 3], chest: [-6, 0, 0], head: [-8, 0, 0],
    shoulderL: [10, 10, 42], elbowL: [-24, 0, 0], handL: [-8, 0, 0],
    shoulderR: [14, -10, -46], elbowR: [-28, 0, 0], handR: [-8, 0, 0],
    hipL: [-6, 0, 8], kneeL: [34, 0, 0], footL: [34, 0, 0],
    hipR: [10, 0, -9], kneeR: [26, 0, 0], footR: [34, 0, 0],
  },
  tuck: {
    spine: [30, 0, 0], chest: [26, 0, 0], neck: [12, 0, 0], head: [16, 0, 0],
    ...both("shoulder", [-58, 10, 16]), ...both("elbow", [-92, 0, 0]), ...both("hip", [-104, 0, 7]), ...both("knee", [112, 0, 0]), ...both("foot", [24, 0, 0]),
  },
  sky: {
    spine: [-16, 0, 0], chest: [-14, 0, 0], head: [-18, 0, 0],
    shoulderL: [0, 74, 118], elbowL: [-48, 0, 0], shoulderR: [0, -70, -106], elbowR: [-56, 0, 0],
    hipL: [14, 0, 16], kneeL: [44, 0, 0], footL: [36, 0, 0], hipR: [4, 0, -18], kneeR: [62, 0, 0], footR: [36, 0, 0],
  },
  reach: {
    spine: [-10, 14, 0], chest: [-10, 18, 0], head: [-12, 10, 0],
    shoulderL: [-150, 0, 22], elbowL: [-16, 0, 0], shoulderR: [28, 0, -30], elbowR: [-26, 0, 0],
    hipL: [18, 0, 5], kneeL: [30, 0, 0], footL: [40, 0, 0], hipR: [-46, 0, -5], kneeR: [66, 0, 0], footR: [30, 0, 0],
  },
  leap: {
    spine: [-6, 0, 2], chest: [-10, 0, 0], head: [2, 0, 0],
    shoulderL: [-14, 82, 118], elbowL: [-52, 0, 0], handL: [-8, 0, 10],
    shoulderR: [-10, -86, -126], elbowR: [-40, 0, 0], handR: [-8, 0, -12],
    hipL: [-72, 0, 9], kneeL: [66, 0, 0], footL: [18, 0, 0], hipR: [24, 0, -8], kneeR: [34, 0, 0], footR: [40, 0, 0],
  },
  burst: {
    spine: [-10, 6, 0], chest: [-12, 6, 0], head: [6, -4, 0],
    shoulderL: [6, 52, 96], elbowL: [-26, 0, 0], handL: [-10, 0, 6],
    shoulderR: [4, -56, -104], elbowR: [-22, 0, 0], handR: [-10, 0, -8],
    hipL: [16, 0, 9], kneeL: [40, 0, 0], footL: [38, 0, 0], hipR: [-78, 0, -7], kneeR: [58, 0, 0], footR: [6, 0, 0],
  },
  fall: {
    spine: [8, 0, 0], chest: [4, 0, 0], head: [14, 0, 0],
    shoulderL: [-8, 30, 82], elbowL: [-34, 0, 0], shoulderR: [-14, -30, -92], elbowR: [-30, 0, 0],
    hipL: [-42, 0, 9], kneeL: [52, 0, 0], footL: [18, 0, 0], hipR: [-30, 0, -9], kneeR: [42, 0, 0], footR: [20, 0, 0],
  },
  crouch: {
    spine: [30, 0, 4], chest: [20, 0, 4], neck: [-10, 0, 0], head: [-14, 0, 0],
    shoulderL: [-46, 6, 34], elbowL: [-30, 0, 0], handL: [-16, 0, 0], shoulderR: [30, 0, -58], elbowR: [-24, 0, 0], handR: [-10, 0, 0],
    hipL: [-108, 0, 13], kneeL: [118, 0, 0], footL: [-24, 0, 0], hipR: [-86, 0, -15], kneeR: [112, 0, 0], footR: [-26, 0, 0],
  },
  settle: {
    spine: [14, 0, 0], chest: [10, 0, 0], head: [8, 0, 0],
    ...both("shoulder", [-12, 0, 16]), ...both("elbow", [-34, 0, 0]), ...both("hip", [-36, 0, 5]), ...both("knee", [52, 0, 0]), ...both("foot", [-16, 0, 0]),
  },
  /** Weight on one leg, one hand up: the pose the whole shot has been heading for. */
  wave: {
    hips: [0, 0, -4], spine: [0, 0, 5], chest: [-3, 0, 2], neck: [0, 0, 3], head: [2, 0, 7],
    shoulderL: [10, -30, 40], elbowL: [-74, 0, 0], handL: [-24, 0, -10],
    shoulderR: [0, -88, -118], elbowR: [-58, 0, 0], handR: [-4, 0, 0],
    hipL: [-3, 0, 12], kneeL: [10, 0, 0], footL: [-6, 0, -6], hipR: [2, 0, 4], kneeR: [2, 0, 0],
  },
  /** Seen on the tablet: leaning out to say hello. */
  hello: {
    spine: [6, 0, -4], chest: [4, 0, -4], head: [2, 0, 10],
    shoulderL: [0, 88, 116], elbowL: [-62, 0, 0], handL: [-4, 0, 0],
    shoulderR: [-26, 0, -14], elbowR: [-52, 0, 0], handR: [-10, 0, 0],
    hipL: [-14, 0, 6], kneeL: [30, 0, 0], footL: [24, 0, 0], hipR: [-30, 0, -8], kneeR: [54, 0, 0], footR: [24, 0, 0],
  },
  /** A hand at the chin, the other arm holding it up. */
  ponder: {
    spine: [5, 0, 4], chest: [5, 0, 3], head: [-6, 0, -9],
    shoulderL: [-34, -58, 10], elbowL: [-96, 0, 0], handL: [-8, 0, 0],
    shoulderR: [-52, 26, 4], elbowR: [-132, 0, 0], handR: [-34, 0, 0],
    hipL: [-10, 0, 5], kneeL: [22, 0, 0], footL: [22, 0, 0], hipR: [-34, 0, 2], kneeR: [70, 0, 0], footR: [20, 0, 0],
  },
  /** Leaning in to press something that is not there yet. */
  touch: {
    spine: [10, 14, 0], chest: [8, 18, 0], neck: [-4, -8, 0], head: [-6, -10, -4],
    shoulderL: [-92, 0, 16], elbowL: [-14, 0, 0], handL: [14, 0, 0],
    shoulderR: [30, 0, -26], elbowR: [-48, 0, 0], handR: [-6, 0, 0],
    hipL: [-26, 0, 5], kneeL: [34, 0, 0], footL: [20, 0, 0], hipR: [22, 0, -7], kneeR: [30, 0, 0], footR: [38, 0, 0],
  },
  /** Here it is. */
  offer: {
    spine: [-5, 0, 0], chest: [-7, 0, 0], head: [2, 0, 0],
    shoulderL: [-34, 40, 48], elbowL: [-42, 0, 0], handL: [-20, 0, 14],
    shoulderR: [-34, -40, -48], elbowR: [-42, 0, 0], handR: [-20, 0, -14],
    hipL: [-4, 0, 7], kneeL: [16, 0, 0], footL: [30, 0, 0], hipR: [-16, 0, -6], kneeR: [36, 0, 0], footR: [28, 0, 0],
  },
  /** Caught by the back of the collar and pulled in: everything loose trails behind. */
  pulled: {
    spine: [22, 0, 0], chest: [18, 0, 0], neck: [8, 0, 0], head: [-18, 0, 0],
    shoulderL: [-88, 0, 20], elbowL: [-10, 0, 0], handL: [10, 0, 0], shoulderR: [-78, 0, -24], elbowR: [-16, 0, 0], handR: [16, 0, 0],
    hipL: [-86, 0, 10], kneeL: [18, 0, 0], footL: [14, 0, 0], hipR: [-74, 0, -12], kneeR: [30, 0, 0], footR: [18, 0, 0],
  },
  /** Flat out, arms like wings. */
  glide: {
    spine: [-12, 0, 0], chest: [-14, 0, 0], neck: [-14, 0, 0], head: [-28, 0, 0],
    ...both("shoulder", [16, 0, 74]), ...both("elbow", [-10, 0, 0]), ...both("hand", [0, 0, 8]),
    hipL: [14, 0, 5], kneeL: [12, 0, 0], footL: [48, 0, 0], hipR: [8, 0, -5], kneeR: [30, 0, 0], footR: [44, 0, 0],
  },
  /** Afloat among the work, one arm out towards it. */
  marvel: {
    spine: [-6, 10, 0], chest: [-8, 12, 0], neck: [-6, 10, 0], head: [-10, 14, 0],
    shoulderL: [-48, 20, 62], elbowL: [-20, 0, 0], handL: [-12, 0, 6], shoulderR: [16, 0, -30], elbowR: [-46, 0, 0], handR: [-8, 0, 0],
    hipL: [-4, 0, 6], kneeL: [20, 0, 0], footL: [34, 0, 0], hipR: [-20, 0, -7], kneeR: [48, 0, 0], footR: [32, 0, 0],
  },
  /** A diver's line, both arms ahead. */
  dive: {
    spine: [-6, 0, 0], chest: [-6, 0, 0], neck: [-10, 0, 0], head: [-16, 0, 0],
    ...both("shoulder", [-172, 0, 10]), ...both("elbow", [-8, 0, 0]), ...both("hand", [8, 0, 0]), ...both("hip", [6, 0, 2]), ...both("knee", [4, 0, 0]), ...both("foot", [56, 0, 0]),
  },
  runA: {
    spine: [12, 0, 0], chest: [4, 14, 0], neck: [-6, -6, 0], head: [-6, -8, 0],
    shoulderL: [46, 0, 10], elbowL: [-88, 0, 0], shoulderR: [-52, 0, -8], elbowR: [-96, 0, 0],
    hipL: [-74, 0, 2], kneeL: [82, 0, 0], footL: [-6, 0, 0], hipR: [30, 0, -2], kneeR: [28, 0, 0], footR: [38, 0, 0],
  },
  runB: {
    spine: [12, 0, 0], chest: [4, -14, 0], neck: [-6, 6, 0], head: [-6, 8, 0],
    shoulderL: [-52, 0, 8], elbowL: [-96, 0, 0], shoulderR: [46, 0, -10], elbowR: [-88, 0, 0],
    hipL: [30, 0, 2], kneeL: [28, 0, 0], footL: [38, 0, 0], hipR: [-74, 0, -2], kneeR: [82, 0, 0], footR: [-6, 0, 0],
  },
  walkA: {
    chest: [2, 8, 0], shoulderL: [26, 0, 7], elbowL: [-18, 0, 0], shoulderR: [-28, 0, -7], elbowR: [-24, 0, 0],
    hipL: [-26, 0, 1], kneeL: [10, 0, 0], footL: [8, 0, 0], hipR: [18, 0, -1], kneeR: [24, 0, 0], footR: [16, 0, 0],
  },
};

const D = Math.PI / 180;
const e = new THREE.Euler();

/** Each pose becomes one quaternion per bone, ready for slerp. */
export function compilePoses(bones: string[]) {
  const out: Record<string, THREE.Quaternion[]> = {};
  for (const [name, pose] of Object.entries(POSES)) {
    out[name] = bones.map((b) => {
      const a = pose[b] ?? [0, 0, 0];
      return new THREE.Quaternion().setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, "ZYX"));
    });
  }
  return out;
}
