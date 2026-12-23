import * as THREE from 'three';
import { inInterior } from './collision.js';

export const EYE = 1.55;
export const RADIUS = 0.34;
const MIN_Y = -38;
const MAX_Y = 152;
const MIN_XZ = -180;
const MAX_XZ = 180;

export function createPlayer(spawn) {
  return {
    pos: new THREE.Vector3(spawn.pos[0], spawn.pos[1], spawn.pos[2]),
    vy: 0,
    yaw: spawn.yaw,
    pitch: spawn.pitch || 0,
    grounded: false,
    eyeH: 1.55,
    torch: true,
    lastSafeX: spawn.pos[0],
    lastSafeY: spawn.pos[1],
    lastSafeZ: spawn.pos[2],
  };
}

export function createCollider(collision, player, keys, touch, camera) {
  const nearbySet = new Set();
  const spheres = [[0, RADIUS, false], [0, 0.27, true]];

  function restoreSafe() {
    player.pos.set(player.lastSafeX, player.lastSafeY, player.lastSafeZ);
    player.vy = 0;
    player.grounded = true;
  }

  function collide(dt) {
    const p = player.pos;
    const stepUp = player.grounded ? 0.62 : 0.08;
    let ground = -1e9;
    collision.nearby(p.x, p.z, 2.5, nearbySet, p.y, 5);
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
      collision.nearby(p.x, p.z, 2.5, nearbySet, prevY, 5);
      for (const i of nearbySet) {
        const t = collision.boxTopY(collision.colliders[i], p.x, p.z, prevY, i);
        if (t > land && t <= prevY + 0.03 && t >= p.y - 0.03) land = t;
      }
      if (land > ground) ground = land;
    }
    // Slope follow: if a walkable top is within a 26° step, stay glued to it.
    if (player.grounded && ground > -1e8 && ground < p.y && p.y - ground < 0.55) {
      p.y = ground;
      player.vy = 0;
    }
    if (p.y <= ground) { p.y = ground; player.vy = 0; player.grounded = true; }
    else player.grounded = false;

    spheres[0][0] = p.y + 0.45;
    spheres[1][0] = p.y + player.eyeH - 0.12;
    const _lv = collision._lv;
    for (let s = 0; s < 2; s++) {
      const cy = spheres[s][0], r = spheres[s][1], isHead = spheres[s][2];
      collision.nearby(p.x, p.z, 2, nearbySet, cy, 3);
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
    p.x = THREE.MathUtils.clamp(p.x, MIN_XZ, MAX_XZ);
    p.z = THREE.MathUtils.clamp(p.z, MIN_XZ, MAX_XZ);
    if (p.y < MIN_Y || p.y > MAX_Y) restoreSafe();

    let roof = 1e9;
    collision.nearby(p.x, p.z, 2, nearbySet, p.y + player.eyeH, 3);
    for (const i of nearbySet) {
      const b = collision.boxBottomY(collision.colliders[i], p.x, p.z, p.y + player.eyeH);
      if (b > p.y + 0.4 && b < roof) roof = b;
    }
    // 1.2 m passages need a reliable duck; ease both down and up.
    const targetEye = Math.min(EYE, Math.max(0.55, roof - p.y - 0.38));
    const ease = Math.min(1, dt * (targetEye < player.eyeH ? 14 : 7));
    player.eyeH += (targetEye - player.eyeH) * ease;

    if (player.grounded) {
      player.lastSafeX = p.x;
      player.lastSafeY = p.y;
      player.lastSafeZ = p.z;
    }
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
    if (touch.padX || touch.padZ) { mx = touch.padX; mz = touch.padZ; }
    player.pos.x += mx * sp * dt;
    player.pos.z += mz * sp * dt;
    if ((keys.Space || touch.padJump) && player.grounded) { player.vy = 4.6; player.grounded = false; }
    if (touch.jump && player.grounded) { player.vy = 4.6; player.grounded = false; touch.jump = false; }
    collide(dt);
    camera.position.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }

  return { collide, movePlayer, restoreSafe };
}
