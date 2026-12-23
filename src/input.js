import * as THREE from 'three';
import { $ } from './hud.js';

export function createInput(renderer, player, tryInteract, toggleTorch) {
  const keys = {};
  const touch = { moveX: 0, moveZ: 0, jump: false };
  let locked = false, dragging = false, lx = 0, ly = 0;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let started = false;

  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF') toggleTorch();
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyE') tryInteract();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });

  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === renderer.domElement;
  });
  renderer.domElement.addEventListener('click', () => {
    if (!started || isTouch) return;
    if (!$('note-panel').classList.contains('hidden')) return;
    renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
  });
  addEventListener('mousemove', (e) => {
    if (locked) {
      player.yaw -= e.movementX * 0.0023;
      player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0023, -1.45, 1.45);
    } else if (dragging && started) {
      player.yaw -= (e.clientX - lx) * 0.004;
      player.pitch = THREE.MathUtils.clamp(player.pitch - (e.clientY - ly) * 0.004, -1.45, 1.45);
      lx = e.clientX; ly = e.clientY;
    }
  });
  renderer.domElement.addEventListener('mousedown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
  addEventListener('mouseup', () => { dragging = false; });

  if (isTouch) {
    $('touch-ui').style.display = 'block';
    const stick = $('stick'), nub = $('nub');
    let stickId = null, sx0 = 0, sy0 = 0, lookId = null, lx0 = 0, ly0 = 0;
    addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && t.clientY > innerHeight * 0.4 && stickId === null) {
          stickId = t.identifier; sx0 = t.clientX; sy0 = t.clientY;
          stick.style.display = 'block';
          stick.style.left = (sx0 - 55) + 'px'; stick.style.top = (sy0 - 55) + 'px';
        } else if (lookId === null && !(t.target.classList && t.target.classList.contains('tbtn'))) {
          lookId = t.identifier; lx0 = t.clientX; ly0 = t.clientY;
        }
      }
    }, { passive: true });
    addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          let dx = (t.clientX - sx0) / 45, dy = (t.clientY - sy0) / 45;
          const l = Math.hypot(dx, dy) || 1; dx /= Math.max(1, l); dy /= Math.max(1, l);
          nub.style.left = (31 + dx * 32) + 'px'; nub.style.top = (31 + dy * 32) + 'px';
          const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
          touch.moveX = -sy * -dy + cy * dx; touch.moveZ = -cy * -dy - sy * dx;
        } else if (t.identifier === lookId) {
          player.yaw -= (t.clientX - lx0) * 0.005;
          player.pitch = THREE.MathUtils.clamp(player.pitch - (t.clientY - ly0) * 0.005, -1.45, 1.45);
          lx0 = t.clientX; ly0 = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          stickId = null; touch.moveX = touch.moveZ = 0; stick.style.display = 'none';
        }
        if (t.identifier === lookId) lookId = null;
      }
    });
    $('t-jump').addEventListener('touchstart', (e) => { touch.jump = true; e.preventDefault(); }, { passive: false });
    $('t-read').addEventListener('touchstart', (e) => { tryInteract(); e.preventDefault(); }, { passive: false });
    $('t-torch').addEventListener('touchstart', (e) => { toggleTorch(); e.preventDefault(); }, { passive: false });
  }

  return {
    keys, touch, isTouch,
    setStarted(v) { started = v; },
    getStarted() { return started; },
  };
}
