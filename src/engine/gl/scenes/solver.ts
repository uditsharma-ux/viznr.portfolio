import { mulberry } from "../../math";

/**
 * A small rigid-body solver for the hero cluster: compound spheres, impulses
 * with friction, soft attraction to the middle. Written for a few dozen bodies;
 * a general physics engine would be a thousand times the code.
 */
const S = Math.sin((43 * Math.PI) / 180);
const C = Math.cos((43 * Math.PI) / 180);
const ARMS = [[S, C, 0], [-S, C, 0], [0, -C, S], [0, -C, -S]];
const LOCAL: number[][] = [[0, 0, 0, 0.3]];
for (const a of ARMS) for (const [t, r] of [[0.46, 0.27], [0.83, 0.262]]) LOCAL.push([a[0] * t, a[1] * t, a[2] * t, r]);
const K = LOCAL.length;
const REACH = 1.12;

export class Solver {
  readonly n: number;
  readonly p: Float32Array;
  readonly v: Float32Array;
  readonly q: Float32Array;
  readonly w: Float32Array;
  readonly s: Float32Array;
  private world: Float32Array;
  private seed: Float32Array;
  pull = [0.75, 1.5, 1.35];
  pointer = { x: 0, y: 0, z: 0.9, vx: 0, vy: 0, r: 0, on: false };
  wind = 0;

  constructor(n: number, seed = 7) {
    this.n = n;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.q = new Float32Array(n * 4);
    this.w = new Float32Array(n * 3);
    this.s = new Float32Array(n);
    this.world = new Float32Array(n * K * 4);
    this.seed = new Float32Array(n * 3);
    const r = mulberry(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283;
      const u = r() * 2 - 1;
      const d = 2 + r() * 2.6;
      const k = Math.sqrt(1 - u * u);
      this.p.set([Math.cos(a) * k * d * 1.5, u * d, Math.sin(a) * k * d * 0.8], i * 3);
      const q = [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5];
      const l = Math.hypot(...q);
      this.q.set(q.map((x) => x / l), i * 4);
      this.s[i] = 0.86 + r() * 0.24;
      this.seed.set([r() * 50, r() * 50, r() * 50], i * 3);
    }
  }

  step(dt: number, time: number) {
    const { n, p, v, q, w, s, world, pull, pointer: m } = this;
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      for (let k = 0; k < 3; k++) v[a + k] += -pull[k] * p[a + k] * dt;
      v[a + 1] += this.wind * dt * (0.7 + 0.6 * Math.sin(this.seed[a] * 3));
      const t = time * 0.35;
      w[a] += Math.sin(t + this.seed[a]) * 0.22 * dt + this.wind * 0.12 * dt * Math.sin(this.seed[a + 1]);
      w[a + 1] += Math.sin(t * 0.9 + this.seed[a + 1]) * 0.26 * dt;
      w[a + 2] += Math.sin(t * 1.1 + this.seed[a + 2]) * 0.2 * dt + this.wind * 0.12 * dt * Math.cos(this.seed[a + 2]);
      const dv = Math.exp(-1.15 * dt);
      const dw = Math.exp(-0.9 * dt);
      for (let k = 0; k < 3; k++) {
        v[a + k] *= dv;
        w[a + k] *= dw;
        p[a + k] += v[a + k] * dt;
      }
      this.spin(i, dt);
      const b = i * 4;
      const [qx, qy, qz, qw] = [q[b], q[b + 1], q[b + 2], q[b + 3]];
      for (let j = 0; j < K; j++) {
        const L = LOCAL[j];
        const x = L[0] * s[i], y = L[1] * s[i], z = L[2] * s[i];
        const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
        const o = (i * K + j) * 4;
        world[o] = x + qw * tx + qy * tz - qz * ty;
        world[o + 1] = y + qw * ty + qz * tx - qx * tz;
        world[o + 2] = z + qw * tz + qx * ty - qy * tx;
        world[o + 3] = L[3] * s[i];
      }
    }
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      for (let j = i + 1; j < n; j++) {
        const b = j * 3;
        const dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2];
        const reach = REACH * (s[i] + s[j]);
        if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
        for (let e = 0; e < K; e++) {
          const oa = (i * K + e) * 4;
          for (let f = 0; f < K; f++) {
            const ob = (j * K + f) * 4;
            const x = dx + world[oa] - world[ob], y = dy + world[oa + 1] - world[ob + 1], z = dz + world[oa + 2] - world[ob + 2];
            const rr = world[oa + 3] + world[ob + 3];
            const d2 = x * x + y * y + z * z;
            if (d2 >= rr * rr || d2 < 1e-6) continue;
            const d = Math.sqrt(d2);
            this.contact(i, j, oa, ob, x / d, y / d, z / d, rr - d);
          }
        }
      }
      if (m.on) {
        for (let e = 0; e < K; e++) {
          const o = (i * K + e) * 4;
          const x = p[a] + world[o] - m.x, y = p[a + 1] + world[o + 1] - m.y, z = p[a + 2] + world[o + 2] - m.z;
          const rr = world[o + 3] + m.r;
          const d2 = x * x + y * y + z * z;
          if (d2 >= rr * rr || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const pen = rr - d;
          const push = pen * 15 * dt;
          const drag = 1.8 * dt;
          this.kick(i, o, (x / d) * push + m.vx * drag, (y / d) * push + m.vy * drag, (z / d) * push * 0.6);
        }
      }
    }
  }

  private spin(i: number, dt: number) {
    const { q, w } = this;
    const a = i * 3, b = i * 4;
    const max = 5;
    const l = Math.hypot(w[a], w[a + 1], w[a + 2]);
    if (l > max) for (let k = 0; k < 3; k++) w[a + k] *= max / l;
    const [x, y, z, r] = [q[b], q[b + 1], q[b + 2], q[b + 3]];
    const [wx, wy, wz] = [w[a] * dt * 0.5, w[a + 1] * dt * 0.5, w[a + 2] * dt * 0.5];
    q[b] = x + wx * r + wy * z - wz * y;
    q[b + 1] = y + wy * r + wz * x - wx * z;
    q[b + 2] = z + wz * r + wx * y - wy * x;
    q[b + 3] = r - wx * x - wy * y - wz * z;
    const m = Math.hypot(q[b], q[b + 1], q[b + 2], q[b + 3]);
    for (let k = 0; k < 4; k++) q[b + k] /= m;
  }

  private kick(i: number, o: number, jx: number, jy: number, jz: number) {
    const { v, w, world } = this;
    const a = i * 3;
    v[a] += jx;
    v[a + 1] += jy;
    v[a + 2] += jz;
    const rx = world[o], ry = world[o + 1], rz = world[o + 2];
    const inv = 2.6;
    w[a] += (ry * jz - rz * jy) * inv;
    w[a + 1] += (rz * jx - rx * jz) * inv;
    w[a + 2] += (rx * jy - ry * jx) * inv;
  }

  private contact(i: number, j: number, oa: number, ob: number, nx: number, ny: number, nz: number, pen: number) {
    const { p, v, w, world } = this;
    const a = i * 3, b = j * 3;
    const fix = Math.min(pen, 0.2) * 0.09;
    p[a] += nx * fix; p[a + 1] += ny * fix; p[a + 2] += nz * fix;
    p[b] -= nx * fix; p[b + 1] -= ny * fix; p[b + 2] -= nz * fix;
    const [ax, ay, az, bx, by, bz] = [world[oa], world[oa + 1], world[oa + 2], world[ob], world[ob + 1], world[ob + 2]];
    const rvx = v[a] + w[a + 1] * az - w[a + 2] * ay - (v[b] + w[b + 1] * bz - w[b + 2] * by);
    const rvy = v[a + 1] + w[a + 2] * ax - w[a] * az - (v[b + 1] + w[b + 2] * bx - w[b] * bz);
    const rvz = v[a + 2] + w[a] * ay - w[a + 1] * ax - (v[b + 2] + w[b] * by - w[b + 1] * bx);
    const vn = rvx * nx + rvy * ny + rvz * nz;
    if (vn > 0) return;
    const jn = -vn * 0.36;
    const f = 0.05;
    const jx = nx * jn - (rvx - vn * nx) * f, jy = ny * jn - (rvy - vn * ny) * f, jz = nz * jn - (rvz - vn * nz) * f;
    this.kick(i, oa, jx, jy, jz);
    this.kick(j, ob, -jx, -jy, -jz);
  }
}
