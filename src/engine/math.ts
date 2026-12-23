export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const step = (v: number, a: number, b: number) => smooth(range(v, a, b));
/** Frame-rate independent exponential approach. `rate` is roughly 1 / seconds. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));

export type EaseName = keyof typeof ease;
export const ease = {
  linear: (t: number) => t,
  inOut: smooth,
  in2: (t: number) => t * t,
  in3: (t: number) => t * t * t,
  out2: (t: number) => 1 - (1 - t) ** 2,
  out3: (t: number) => 1 - (1 - t) ** 3,
  out4: (t: number) => 1 - (1 - t) ** 4,
  inOut3: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  expoOut: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  expoInOut: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2),
  backOut: (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
  hold: () => 0,
};

export type Key = [time: number, value: number, easing?: string];

/** Samples a keyframe track. Pure function of time, therefore always reversible. */
export function sample(track: readonly (readonly (number | string)[])[], t: number): number {
  const n = track.length;
  if (t <= (track[0][0] as number)) return track[0][1] as number;
  const last = track[n - 1];
  if (t >= (last[0] as number)) return last[1] as number;
  let i = 1;
  while ((track[i][0] as number) < t) i++;
  const a = track[i - 1];
  const b = track[i];
  const k = (t - (a[0] as number)) / ((b[0] as number) - (a[0] as number));
  const e = ease[(b[2] as EaseName) ?? "inOut"] ?? smooth;
  return lerp(a[1] as number, b[1] as number, e(k));
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
