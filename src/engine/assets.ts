import type * as THREE from "three";
import { parseMesh } from "./gl/mesh";

/** Byte weights are only used to make the counter honest before headers arrive. */
type Job = { url: string; weight: number; done: number; promise?: Promise<ArrayBuffer> };

class Assets {
  private jobs = new Map<string, Job>();
  private meshes = new Map<string, Promise<THREE.BufferGeometry>>();
  private extra = { total: 0, done: 0 };
  failed: string[] = [];

  bytes(url: string, weight = 50_000) {
    let job = this.jobs.get(url);
    if (!job) {
      job = { url, weight, done: 0 };
      this.jobs.set(url, job);
      job.promise = this.stream(job).catch((e) => {
        this.failed.push(url);
        job!.done = job!.weight;
        throw e;
      });
      this.hold(job.promise);
    }
    return job.promise!;
  }

  private async stream(job: Job) {
    const res = await fetch(job.url);
    if (!res.ok || !res.body) throw new Error(`${job.url}: ${res.status}`);
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      size += value.length;
      job.done = Math.min(size, job.weight * 0.99);
    }
    job.done = job.weight;
    const out = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out.buffer;
  }

  mesh(name: string, weight: number) {
    const url = `/models/${name}.bin`;
    if (!this.meshes.has(url)) this.meshes.set(url, this.bytes(url, weight).then(parseMesh));
    return this.meshes.get(url)!;
  }

  private open = new Set<Promise<unknown>>();
  private closed = 0;
  private hold(p: Promise<unknown>) {
    this.open.add(p);
    const drop = () => {
      this.open.delete(p);
      this.closed++;
    };
    p.then(drop, drop);
  }

  /** Counts any other piece of preparation, such as fonts or shader compiles. */
  track<T>(p: Promise<T>, weight = 60_000): Promise<T> {
    this.extra.total += weight;
    const end = () => (this.extra.done += weight);
    p.then(end, end);
    this.hold(p);
    return p;
  }

  /** Resolves once nothing is outstanding, whether it worked or not. */
  async settled() {
    let open = -1;
    while (this.open.size && open !== this.open.size + this.closed) {
      open = this.open.size + this.closed;
      await Promise.allSettled([...this.open]);
    }
  }

  get progress() {
    let total = this.extra.total;
    let done = this.extra.done;
    for (const j of this.jobs.values()) {
      total += j.weight;
      done += j.done;
    }
    return total ? done / total : 0;
  }
}

export const assets = new Assets();
