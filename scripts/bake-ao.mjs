#!/usr/bin/env node
/**
 * Bake 64-direction per-instance AO into public/data/ao.bin
 *
 * Layout:
 *   magic "TEA1"
 *   version u32 = 1
 *   nMaterials u32
 *   for each material (same order as world.bin):
 *     nameLen u8 + name + pad4
 *     count u32
 *     ao float32[count]   // 0 = fully occluded, 1 = open
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function align4(n) { return (n + 3) & ~3; }

function parseWorld(buf) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let o = 4;
  o += 4;
  const nMaterials = view.getUint32(o, true); o += 4;
  const materials = [];
  for (let m = 0; m < nMaterials; m++) {
    const len = buf[o];
    const name = buf.slice(o + 1, o + 1 + len).toString('utf8');
    o += align4(1 + len);
    const count = view.getUint32(o, true); o += 4;
    const boxes = new Float32Array(buf.buffer, buf.byteOffset + o, count * 10);
    o += count * 40;
    materials.push({ name, count, boxes });
  }
  return materials;
}

function dirs64() {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 64; i++) {
    const y = 1 - (i / 63) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * i;
    out.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  return out;
}

const world = parseWorld(fs.readFileSync(path.join(root, 'public/data/world.bin')));
const DIRS = dirs64();

// Spatial hash of AABB proxies (ignore rotation for bake speed; boxes are mostly axis-aligned).
const CELL = 4;
const grid = new Map();
const all = [];
for (const mat of world) {
  for (let i = 0; i < mat.count; i++) {
    const o = i * 10;
    const b = {
      x: mat.boxes[o], y: mat.boxes[o + 1], z: mat.boxes[o + 2],
      hx: mat.boxes[o + 3] * 0.5, hy: mat.boxes[o + 4] * 0.5, hz: mat.boxes[o + 5] * 0.5,
    };
    const id = all.length;
    all.push(b);
    const x0 = Math.floor((b.x - b.hx) / CELL), x1 = Math.floor((b.x + b.hx) / CELL);
    const z0 = Math.floor((b.z - b.hz) / CELL), z1 = Math.floor((b.z + b.hz) / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = ix + ':' + iz;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(id);
    }
  }
}

function nearby(x, z) {
  const ids = new Set();
  const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const l = grid.get((ix + dx) + ':' + (iz + dz));
    if (l) for (const i of l) ids.add(i);
  }
  return ids;
}

function hitAABB(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0, tmax = maxT;
  const slabs = [
    [ox, dx, b.x - b.hx, b.x + b.hx],
    [oy, dy, b.y - b.hy, b.y + b.hy],
    [oz, dz, b.z - b.hz, b.z + b.hz],
  ];
  for (const [o, d, mn, mx] of slabs) {
    if (Math.abs(d) < 1e-8) {
      if (o < mn || o > mx) return false;
    } else {
      let t1 = (mn - o) / d, t2 = (mx - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return tmax >= 0.02;
}

function bakeInstance(selfId, b) {
  const neigh = nearby(b.x, b.z);
  let open = 0;
  const reach = 1.8;
  for (const [dx, dy, dz] of DIRS) {
    const ox = b.x + dx * (Math.max(b.hx, b.hy, b.hz) + 0.04);
    const oy = b.y + dy * (Math.max(b.hx, b.hy, b.hz) + 0.04);
    const oz = b.z + dz * (Math.max(b.hx, b.hy, b.hz) + 0.04);
    let occluded = false;
    for (const id of neigh) {
      if (id === selfId) continue;
      if (hitAABB(ox, oy, oz, dx, dy, dz, all[id], reach)) { occluded = true; break; }
    }
    if (!occluded) open++;
  }
  // Bias toward readable interiors: never fully black.
  return 0.28 + 0.72 * (open / 64);
}

const chunks = [];
function push(b) { chunks.push(Buffer.isBuffer(b) ? b : Buffer.from(b)); }
function u8(v) { const b = Buffer.alloc(1); b.writeUInt8(v); push(b); }
function u32(v) { const b = Buffer.alloc(4); b.writeUInt32LE(v); push(b); }
function nameBytes(name) {
  const raw = Buffer.from(name, 'utf8');
  u8(raw.length); push(raw);
  const pad = align4(1 + raw.length) - (1 + raw.length);
  if (pad) push(Buffer.alloc(pad));
}

push(Buffer.from('TEA1'));
u32(1);
u32(world.length);

let cursor = 0;
const t0 = Date.now();
for (const mat of world) {
  nameBytes(mat.name);
  u32(mat.count);
  const ao = Buffer.alloc(mat.count * 4);
  for (let i = 0; i < mat.count; i++) {
    const v = bakeInstance(cursor + i, all[cursor + i]);
    ao.writeFloatLE(v, i * 4);
  }
  push(ao);
  cursor += mat.count;
  console.log('baked', mat.name, mat.count, 'elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

const out = Buffer.concat(chunks);
fs.writeFileSync(path.join(root, 'public/data/ao.bin'), out);
console.log('Wrote ao.bin', out.length, 'bytes in', ((Date.now() - t0) / 1000).toFixed(1), 's');
