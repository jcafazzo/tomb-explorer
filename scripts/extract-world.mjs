#!/usr/bin/env node
/**
 * Extract DATA from the original single-file Tomb Explorer build.
 *
 * Binary layout (little-endian), public/data/world.bin:
 *   magic        4 bytes  "TEW1"
 *   version      u32      1
 *   nMaterials   u32
 *   for each material:
 *     nameLen    u8
 *     name       utf8
 *     pad to 4-byte alignment
 *     count      u32
 *     boxes      count * 10 * f32   // x y z sx sy sz rx ry rz shade
 *   nWalls       u32
 *   for each wall:
 *     nameLen    u8
 *     name       utf8
 *     pad to 4
 *     pCount     u32
 *     positions  pCount * f32
 *     uvCount    u32
 *     uvs        uvCount * f32
 *   colliderCount u32
 *   colliders     colliderCount * 9 * f32  // x y z sx sy sz rx ry rz
 *   noFloorCount  u32
 *   noFloor       noFloorCount * u32
 *
 * Metadata (notes, chambers, spawn, material names) goes to world.json.
 * Original JPEG textures are written under public/data/textures/ for Step 0 parity.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcHtml = process.argv[2] || path.join(root, 'index.html');
const html = fs.readFileSync(srcHtml, 'utf8');
const start = html.indexOf('const DATA = ');
const end = html.indexOf(';\nconst $', start);
if (start < 0 || end < 0) {
  console.error('Could not find const DATA in', srcHtml);
  process.exit(1);
}
const data = JSON.parse(html.slice(start + 'const DATA = '.length, end));

const outDir = path.join(root, 'public', 'data');
const texDir = path.join(outDir, 'textures');
fs.mkdirSync(texDir, { recursive: true });

function align4(n) { return (n + 3) & ~3; }

const chunks = [];
function push(buf) { chunks.push(Buffer.isBuffer(buf) ? buf : Buffer.from(buf)); }
function u8(v) { const b = Buffer.alloc(1); b.writeUInt8(v); push(b); }
function u32(v) { const b = Buffer.alloc(4); b.writeUInt32LE(v); push(b); }
function f32s(arr) {
  const b = Buffer.alloc(arr.length * 4);
  for (let i = 0; i < arr.length; i++) b.writeFloatLE(arr[i], i * 4);
  push(b);
}
function nameBytes(name) {
  const raw = Buffer.from(name, 'utf8');
  u8(raw.length);
  push(raw);
  const pad = align4(1 + raw.length) - (1 + raw.length);
  if (pad) push(Buffer.alloc(pad));
}

push(Buffer.from('TEW1'));
u32(1);

const materialNames = Object.keys(data.boxes);
u32(materialNames.length);
const boxCounts = {};
for (const name of materialNames) {
  const list = data.boxes[name];
  boxCounts[name] = list.length;
  nameBytes(name);
  u32(list.length);
  const flat = new Float32Array(list.length * 10);
  for (let i = 0; i < list.length; i++) flat.set(list[i], i * 10);
  f32s(flat);
}

const wallNames = Object.keys(data.walls);
u32(wallNames.length);
const wallCounts = {};
for (const name of wallNames) {
  const w = data.walls[name];
  wallCounts[name] = { positions: w.p.length, uvs: w.uv.length };
  nameBytes(name);
  u32(w.p.length);
  f32s(w.p);
  u32(w.uv.length);
  f32s(w.uv);
}

u32(data.colliders.length);
{
  const flat = new Float32Array(data.colliders.length * 9);
  for (let i = 0; i < data.colliders.length; i++) flat.set(data.colliders[i], i * 9);
  f32s(flat);
}

u32(data.noFloor.length);
{
  const b = Buffer.alloc(data.noFloor.length * 4);
  for (let i = 0; i < data.noFloor.length; i++) b.writeUInt32LE(data.noFloor[i], i * 4);
  push(b);
}

const bin = Buffer.concat(chunks);
fs.writeFileSync(path.join(outDir, 'world.bin'), bin);

const textures = {};
for (const [name, uri] of Object.entries(data.textures || {})) {
  const m = /^data:image\/jpeg;base64,(.+)$/.exec(uri);
  if (!m) throw new Error('Unexpected texture uri for ' + name);
  const file = `${name}.jpg`;
  fs.writeFileSync(path.join(texDir, file), Buffer.from(m[1], 'base64'));
  textures[name] = `data/textures/${file}`;
}

const meta = {
  version: 1,
  source: 'index.html DATA extract',
  spawn: data.spawn,
  notes: data.notes,
  chambers: data.chambers,
  materials: materialNames,
  boxCounts,
  wallCounts,
  colliderCount: data.colliders.length,
  noFloorCount: data.noFloor.length,
  textures,
  plugs: [
    { i: 36, pos: data.boxes.granite[36].slice(0, 3), size: data.boxes.granite[36].slice(3, 6) },
    { i: 37, pos: data.boxes.granite[37].slice(0, 3), size: data.boxes.granite[37].slice(3, 6) },
    { i: 38, pos: data.boxes.granite[38].slice(0, 3), size: data.boxes.granite[38].slice(3, 6) },
  ],
};
fs.writeFileSync(path.join(outDir, 'world.json'), JSON.stringify(meta, null, 2));

console.log('Wrote', path.join(outDir, 'world.bin'), bin.length, 'bytes');
console.log('Wrote world.json notes', meta.notes.length, 'spawn', meta.spawn);
console.log('Textures', Object.keys(textures).join(', '));
console.log('Box counts', boxCounts);
