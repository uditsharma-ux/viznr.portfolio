import * as THREE from "three";

/** Reader for the quantised "VZM1" files written by scripts/assets/sdf_mesh.py. */
export function parseMesh(buffer: ArrayBuffer): THREE.BufferGeometry {
  const head = new DataView(buffer);
  if (head.getUint32(0, false) !== 0x565a4d31) throw new Error("Not a VZM1 mesh");
  const count = head.getUint32(4, true);
  const indices = head.getUint32(8, true);
  const wide = head.getUint32(12, true) === 1;
  const origin = [16, 20, 24].map((o) => head.getFloat32(o, true));
  const scale = head.getFloat32(28, true);
  const stride = 12;
  const body = 32;
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) position[i * 3 + k] = origin[k] + (head.getUint16(body + i * stride + k * 2, true) / 65535) * scale;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  const bytes = new THREE.InterleavedBuffer(new Uint8Array(buffer, body, count * stride), stride);
  const signed = new THREE.InterleavedBuffer(new Int8Array(buffer, body, count * stride), stride);
  g.setAttribute("tag", new THREE.InterleavedBufferAttribute(bytes, 2, 6, false));
  g.setAttribute("normal", new THREE.InterleavedBufferAttribute(signed, 3, 8, true));
  g.setAttribute("ao", new THREE.InterleavedBufferAttribute(bytes, 1, 11, true));
  const at = body + count * stride;
  g.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(buffer.slice(at, at + indices * 4)) : new Uint16Array(buffer.slice(at, at + indices * 2)), 1));
  return g;
}
