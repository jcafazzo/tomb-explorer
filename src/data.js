/** Load world.bin + world.json extracted from the original DATA blob. */

function align4(n) {
  return (n + 3) & ~3;
}

function readName(view, bytes, offset) {
  const len = view.getUint8(offset);
  const name = new TextDecoder().decode(bytes.subarray(offset + 1, offset + 1 + len));
  return { name, offset: offset + align4(1 + len) };
}

export function parseWorldBin(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'TEW1') throw new Error('world.bin magic mismatch');
  let o = 4;
  const version = view.getUint32(o, true); o += 4;
  if (version !== 1) throw new Error('unsupported world.bin version ' + version);

  const nMaterials = view.getUint32(o, true); o += 4;
  const boxes = {};
  for (let m = 0; m < nMaterials; m++) {
    const named = readName(view, bytes, o); o = named.offset;
    const count = view.getUint32(o, true); o += 4;
    const arr = new Float32Array(buffer, o, count * 10);
    boxes[named.name] = arr;
    o += count * 10 * 4;
  }

  const nWalls = view.getUint32(o, true); o += 4;
  const walls = {};
  for (let w = 0; w < nWalls; w++) {
    const named = readName(view, bytes, o); o = named.offset;
    const pCount = view.getUint32(o, true); o += 4;
    const p = new Float32Array(buffer, o, pCount);
    o += pCount * 4;
    const uvCount = view.getUint32(o, true); o += 4;
    const uv = new Float32Array(buffer, o, uvCount);
    o += uvCount * 4;
    walls[named.name] = { p, uv };
  }

  const colliderCount = view.getUint32(o, true); o += 4;
  const colliders = new Float32Array(buffer, o, colliderCount * 9);
  o += colliderCount * 9 * 4;

  const noFloorCount = view.getUint32(o, true); o += 4;
  const noFloor = new Uint32Array(buffer, o, noFloorCount);

  return { boxes, walls, colliders, colliderCount, noFloor, noFloorCount };
}

function b64ToBuf(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function loadWorld() {
  let meta, bin;
  if (window.__WORLD_JSON && window.__WORLD_BIN_B64) {
    meta = window.__WORLD_JSON;
    bin = b64ToBuf(window.__WORLD_BIN_B64);
  } else {
    [meta, bin] = await Promise.all([
      fetch('./data/world.json').then((r) => {
        if (!r.ok) throw new Error('world.json failed to load');
        return r.json();
      }),
      fetch('./data/world.bin').then((r) => {
        if (!r.ok) throw new Error('world.bin failed to load');
        return r.arrayBuffer();
      }),
    ]);
  }
  const parsed = parseWorldBin(bin);
  return {
    ...parsed,
    notes: meta.notes,
    chambers: meta.chambers,
    spawn: meta.spawn,
    textures: meta.textures,
    plugs: meta.plugs,
    boxCounts: meta.boxCounts,
    meta,
  };
}

export function boxCount(boxes, name) {
  const a = boxes[name];
  return a ? (a.length / 10) | 0 : 0;
}

export function boxAt(arr, i, out) {
  const o = i * 10;
  out[0] = arr[o]; out[1] = arr[o + 1]; out[2] = arr[o + 2];
  out[3] = arr[o + 3]; out[4] = arr[o + 4]; out[5] = arr[o + 5];
  out[6] = arr[o + 6]; out[7] = arr[o + 7]; out[8] = arr[o + 8];
  out[9] = arr[o + 9];
  return out;
}
