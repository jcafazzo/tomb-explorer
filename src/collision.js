import * as THREE from 'three';

const tick = () => new Promise((r) => setTimeout(r, 0));

export function inInterior(x, z) {
  return x > -16 && x < 26 && z > -118 && z < 22;
}

export async function buildColliders(DATA, progress) {
  const colliders = [];
  const CELL = 4;
  const YCELL = 4;
  const grid = new Map();
  const M = new THREE.Matrix4(), inv = new THREE.Matrix4();
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  const v = new THREE.Vector3(), unit = new THREE.Vector3(1, 1, 1);
  const src = DATA.colliders;
  const n = DATA.colliderCount;
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    e.set(src[o + 6], src[o + 7], src[o + 8]);
    q.setFromEuler(e);
    v.set(src[o], src[o + 1], src[o + 2]);
    M.compose(v, q, unit);
    inv.copy(M).invert();
    colliders.push({
      m: M.clone(), inv: inv.clone(), q: q.clone(),
      sx: src[o + 3], sy: src[o + 4], sz: src[o + 5],
      cx: src[o], cy: src[o + 1], cz: src[o + 2],
    });
    if ((colliders.length & 255) === 0) await tick();
  }
  progress(0.5);
  const min = new THREE.Vector3(), max = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    min.set(1e9, 1e9, 1e9); max.set(-1e9, -1e9, -1e9);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      p.set(sx * c.sx / 2, sy * c.sy / 2, sz * c.sz / 2).applyMatrix4(c.m);
      min.min(p); max.max(p);
    }
    c.minY = min.y; c.maxY = max.y;
    for (let ix = Math.floor(min.x / CELL); ix <= Math.floor(max.x / CELL); ix++)
      for (let iy = Math.floor(min.y / YCELL); iy <= Math.floor(max.y / YCELL); iy++)
        for (let iz = Math.floor(min.z / CELL); iz <= Math.floor(max.z / CELL); iz++) {
          const k = ix + ':' + iy + ':' + iz;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(i);
        }
    if ((i & 255) === 255) await tick();
  }
  progress(1);

  const noFloor = new Set(DATA.noFloor);
  const _lv = new THREE.Vector3();

  function nearby(x, z, r, out, y = 0, yr = 6) {
    out.clear();
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const y0 = Math.floor((y - yr) / YCELL), y1 = Math.floor((y + yr) / YCELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let ix = x0; ix <= x1; ix++)
      for (let iy = y0; iy <= y1; iy++)
        for (let iz = z0; iz <= z1; iz++) {
          const l = grid.get(ix + ':' + iy + ':' + iz);
          if (l) for (let n = 0; n < l.length; n++) out.add(l[n]);
        }
    return out;
  }

  function boxTopY(c, x, z, feetY, idx) {
    if (noFloor.has(idx)) return -1e9;
    _lv.set(x, feetY + 0.6, z).applyMatrix4(c.inv);
    if (Math.abs(_lv.x) > c.sx / 2 + 0.32 || Math.abs(_lv.z) > c.sz / 2 + 0.32) return -1e9;
    _lv.y = c.sy / 2;
    return _lv.applyMatrix4(c.m).y;
  }

  function boxBottomY(c, x, z, eyeY) {
    _lv.set(x, eyeY, z).applyMatrix4(c.inv);
    if (Math.abs(_lv.x) > c.sx / 2 + 0.28 || Math.abs(_lv.z) > c.sz / 2 + 0.28) return 1e9;
    _lv.y = -c.sy / 2;
    return _lv.applyMatrix4(c.m).y;
  }

  function pyramidPush(p) {
    const { x, y, z } = p;
    if (y < -0.5 || y > 150) return;
    if (inInterior(x, z)) return;
    const hw = 115.2 * (1 - y / 146.6) - 0.4;
    if (hw <= 0) return;
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax < hw && az < hw) {
      if (hw - ax < hw - az) p.x = Math.sign(x || 1) * hw; else p.z = Math.sign(z || 1) * hw;
    }
  }

  return { colliders, nearby, boxTopY, boxBottomY, pyramidPush, noFloor, _lv };
}
