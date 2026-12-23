/* Seeded procedural PBR maps: albedo, roughness, bump. Runs off the main thread. */

function mulberry32(a) {
  return function () {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t) { return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }

function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + seed * 1442695041;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = fade(x - x0), fy = fade(y - y0);
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x0 + 1, y0, seed);
  const v01 = hash2(x0, y0 + 1, seed);
  const v11 = hash2(x0 + 1, y0 + 1, seed);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm(x, y, seed, oct = 5) {
  let a = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    a += amp * valueNoise(x * f, y * f, seed + i * 19);
    n += amp; amp *= 0.5; f *= 2.03;
  }
  return a / n;
}

function worley(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let md = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = x0 + i, cy = y0 + j;
    const px = cx + hash2(cx, cy, seed);
    const py = cy + hash2(cx, cy, seed + 91);
    const dx = px - x, dy = py - y;
    const d = dx * dx + dy * dy;
    if (d < md) md = d;
  }
  return Math.sqrt(md);
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

function writeRGB(buf, i, r, g, b) {
  buf[i] = (clamp01(r) * 255) | 0;
  buf[i + 1] = (clamp01(g) * 255) | 0;
  buf[i + 2] = (clamp01(b) * 255) | 0;
  buf[i + 3] = 255;
}

function makeMaps(kind, size, seed) {
  const albedo = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  const bump = new Uint8ClampedArray(size * size * 4);
  const rng = mulberry32(seed);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const i = (y * size + x) * 4;
      let r, g, b, rg, bp;

      if (kind === 'limestone' || kind === 'fine') {
        const dressed = kind === 'fine';
        const seamU = Math.abs(((u * (dressed ? 8 : 5)) % 1) - 0.5);
        const seamV = Math.abs(((v * (dressed ? 10 : 6) + (Math.floor(u * (dressed ? 8 : 5)) % 2) * 0.5) % 1) - 0.5);
        const mortar = (seamU > 0.47 || seamV > 0.47) ? 1 : 0;
        const n = fbm(u * 6, v * 6, seed, 5);
        const w = worley(u * 10, v * 10, seed + 3);
        const chisel = Math.abs(Math.sin((v * 48 + n * 4) * Math.PI)) * 0.08;
        const base = dressed ? 0.78 : 0.70;
        r = base + n * 0.10 - mortar * 0.18;
        g = (dressed ? 0.74 : 0.64) + n * 0.08 - mortar * 0.16;
        b = (dressed ? 0.64 : 0.52) + n * 0.06 - mortar * 0.12;
        rg = 0.82 + n * 0.12 + mortar * 0.08;
        bp = 0.45 + n * 0.25 + chisel + (1 - w) * 0.12 - mortar * 0.28;
      } else if (kind === 'bedrock') {
        const n = fbm(u * 4, v * 4, seed, 6);
        const w = worley(u * 7, v * 7, seed);
        r = 0.42 + n * 0.16;
        g = 0.36 + n * 0.12;
        b = 0.28 + n * 0.08;
        rg = 0.92 + n * 0.06;
        bp = 0.25 + n * 0.45 + (1 - w) * 0.3;
      } else if (kind === 'granite') {
        const n = fbm(u * 8, v * 8, seed, 4);
        const speck = hash2(x, y, seed);
        const quartz = speck > 0.88 ? 1 : 0;
        const feld = speck > 0.70 && speck <= 0.88 ? 1 : 0;
        r = 0.42 + n * 0.08 + feld * 0.24 + quartz * 0.34;
        g = 0.20 + n * 0.05 + feld * 0.13 + quartz * 0.30;
        b = 0.16 + n * 0.04 + feld * 0.08 + quartz * 0.28;
        rg = 0.36 + n * 0.18 - quartz * 0.10;
        bp = 0.38 + n * 0.18 + quartz * 0.32 + feld * 0.16;
      } else if (kind === 'wood') {
        const grain = fbm(u * 2, v * 18, seed, 4);
        const ring = Math.sin((u * 14 + grain * 3) * Math.PI) * 0.5 + 0.5;
        r = 0.38 + ring * 0.16 + grain * 0.06;
        g = 0.24 + ring * 0.10;
        b = 0.12 + ring * 0.05;
        rg = 0.7 + grain * 0.15;
        bp = 0.4 + ring * 0.25;
      } else { // sand
        const n = fbm(u * 10, v * 10, seed, 5);
        const w = worley(u * 16, v * 16, seed);
        r = 0.72 + n * 0.12;
        g = 0.58 + n * 0.10;
        b = 0.36 + n * 0.08;
        rg = 0.95;
        bp = 0.45 + n * 0.2 + (1 - w) * 0.15;
      }
      writeRGB(albedo, i, r, g, b);
      writeRGB(rough, i, rg, rg, rg);
      writeRGB(bump, i, bp, bp, bp);
    }
  }
  void rng;
  return { albedo, rough, bump };
}

const KINDS = [
  ['limestone', 256, 11],
  ['fine', 256, 23],
  ['bedrock', 256, 37],
  ['granite', 256, 41],
  ['wood', 256, 53],
  ['sand', 256, 67],
];

self.onmessage = () => {
  const out = {};
  const transfer = [];
  for (const [kind, size, seed] of KINDS) {
    const maps = makeMaps(kind, size, seed);
    out[kind] = { size, albedo: maps.albedo.buffer, rough: maps.rough.buffer, bump: maps.bump.buffer };
    transfer.push(maps.albedo.buffer, maps.rough.buffer, maps.bump.buffer);
  }
  self.postMessage(out, transfer);
};
