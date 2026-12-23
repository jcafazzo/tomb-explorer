import * as THREE from 'three';
import { inInterior } from './collision.js';

export const EYE = 1.55;
export const RADIUS = 0.34;

export function createPlayer(spawn) {
  return {
    pos: new THREE.Vector3(...spawn.pos),
    vy: 0,
    yaw: spawn.yaw,
    pitch: spawn.pitch || 0,
    grounded: false,
    eyeH: 1.55,
    torch: true,
  };
}

export function createCollider(collision, player, keys, touch, camera) {
  const nearbySet = new Set();
  const spheres = [[0, RADIUS, false], [0, 0.27, true]];

  function collide(dt) {
    const p = player.pos;
    const stepUp = player.grounded ? 0.55 : 0.08;
    let ground = -1e9;
    collision.nearby(p.x, p.z, 2.5, nearbySet);
    for (const i of nearbySet) {
      const t = collision.boxTopY(collision.colliders[i], p.x, p.z, p.y, i);
      if (t > ground && t <= p.y + stepUp) ground = t;
    }
    if (p.y <= 0.02 && ground < 0 && !inInterior(p.x, p.z)) ground = 0;
    const prevY = p.y;
    player.vy -= 16 * dt;
    p.y += player.vy * dt;
    if (!player.grounded && player.vy < 0) {
      let land = -1e9;
      collision.nearby(p.x, p.z, 2.5, nearbySet);
      for (const i of nearbySet) {
        const t = collision.boxTopY(collision.colliders[i], p.x, p.z, prevY, i);
        if (t > land && t <= prevY + 0.03 && t >= p.y - 0.03) land = t;
      }
      if (land > ground) ground = land;
    }
    if (p.y <= ground) { p.y = ground; player.vy = 0; player.grounded = true; }
    else player.grounded = false;

    spheres[0][0] = p.y + 0.45;
    spheres[1][0] = p.y + player.eyeH - 0.12;
    const _lv = collision._lv;
    for (const sph of spheres) {
      const cy = sph[0], r = sph[1], isHead = sph[2];
      collision.nearby(p.x, p.z, 2, nearbySet);
      for (const i of nearbySet) {
        const c = collision.colliders[i];
        _lv.set(p.x, cy, p.z).applyMatrix4(c.inv);
        const qx = THREE.MathUtils.clamp(_lv.x, -c.sx / 2, c.sx / 2);
        const qy = THREE.MathUtils.clamp(_lv.y, -c.sy / 2, c.sy / 2);
        const qz = THREE.MathUtils.clamp(_lv.z, -c.sz / 2, c.sz / 2);
        const dx = _lv.x - qx, dy = _lv.y - qy, dz = _lv.z - qz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2), push = (r - d) / d;
            _lv.set(dx * push, dy * push * 0.25, dz * push).applyQuaternion(c.q);
            p.x += _lv.x; p.z += _lv.z;
          } else {
            const px = c.sx / 2 - Math.abs(_lv.x);
            const py = c.sy / 2 - Math.abs(_lv.y);
            const pz = c.sz / 2 - Math.abs(_lv.z);
            if (py <= px && py <= pz) {
              if (isHead) {
                _lv.y = -c.sy / 2;
                const bottomY = _lv.applyMatrix4(c.m).y;
                player.eyeH = Math.max(0.55, Math.min(player.eyeH, bottomY - p.y - 0.42));
              }
            } else {
              if (px < pz) _lv.set((Math.sign(_lv.x) || 1) * (px + r), 0, 0);
              else _lv.set(0, 0, (Math.sign(_lv.z) || 1) * (pz + r));
              _lv.applyQuaternion(c.q);
              p.x += _lv.x; p.z += _lv.z;
            }
          }
        }
      }
    }
    collision.pyramidPush(p);
    p.x = THREE.MathUtils.clamp(p.x, -600, 600);
    p.z = THREE.MathUtils.clamp(p.z, -600, 600);
    let roof = 1e9;
    collision.nearby(p.x, p.z, 2, nearbySet);
    for (const i of nearbySet) {
      const b = collision.boxBottomY(collision.colliders[i], p.x, p.z, p.y + player.eyeH);
      if (b > p.y + 0.4 && b < roof) roof = b;
    }
    const targetEye = Math.min(EYE, Math.max(0.55, roof - p.y - 0.42));
    if (targetEye < player.eyeH) player.eyeH = targetEye;
    else player.eyeH += (targetEye - player.eyeH) * Math.min(1, dt * 8);
  }

  function movePlayer(dt) {
    const run = (keys.ShiftLeft || keys.ShiftRight) ? 1.7 : 1;
    const crouch = player.eyeH < 1.15 ? 0.55 : 1;
    const sp = 3.4 * run * crouch;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let mx = 0, mz = 0;
    if (f || s) {
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      mx = (-sy * f + cy * s); mz = (-cy * f - sy * s);
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
    }
    if (touch.moveX || touch.moveZ) { mx = touch.moveX; mz = touch.moveZ; }
    player.pos.x += mx * sp * dt;
    player.pos.z += mz * sp * dt;
    if (keys.Space && player.grounded) { player.vy = 4.6; player.grounded = false; }
    if (touch.jump && player.grounded) { player.vy = 4.6; player.grounded = false; touch.jump = false; }
    collide(dt);
    camera.position.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }

  return { collide, movePlayer };
}
