import * as THREE from 'three';
import { $ } from './hud.js';

export function createInput(renderer, player, tryInteract, toggleTorch) {
  const keys = {};
  const touch = { moveX: 0, moveZ: 0, jump: false, padX: 0, padZ: 0, padJump: false };
  let locked = false, dragging = false, lx = 0, ly = 0;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let started = false;
  const hint = $('lock-hint');

  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF') toggleTorch();
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyE') tryInteract();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });

  function requestLock() {
    if (!started || isTouch) return;
    if (!$('note-panel').classList.contains('hidden')) return;
    if ($('measure') && !$('measure').classList.contains('hidden')) return;
    const req = renderer.domElement.requestPointerLock;
    if (!req) return;
    try {
      const result = req.call(renderer.domElement);
      if (result && typeof result.catch === 'function') {
        result.catch(() => { if (hint) { hint.dataset.needed = '1'; hint.style.display = 'block'; } });
      }
    } catch (e) {
      if (hint) { hint.dataset.needed = '1'; hint.style.display = 'block'; }
    }
  }

  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === renderer.domElement;
    if (hint) hint.style.display = started && !locked && !isTouch && hint.dataset.needed === '1' ? 'block' : 'none';
  });
  document.addEventListener('pointerlockerror', () => {
    locked = false;
    if (hint) { hint.dataset.needed = '1'; hint.style.display = 'block'; }
  });
  renderer.domElement.addEventListener('click', () => { requestLock(); });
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

  function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return;
    const gp = pads[0];
    if (!gp) { touch.padX = touch.padZ = 0; touch.padJump = false; return; }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const lx = Math.abs(ax) > 0.18 ? ax : 0;
    const ly = Math.abs(ay) > 0.18 ? ay : 0;
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    touch.padX = -sy * -ly + cy * lx;
    touch.padZ = -cy * -ly - sy * lx;
    const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
    if (Math.abs(rx) > 0.18) player.yaw -= rx * 0.045;
    if (Math.abs(ry) > 0.18) player.pitch = THREE.MathUtils.clamp(player.pitch - ry * 0.04, -1.45, 1.45);
    touch.padJump = !!(gp.buttons[0] && gp.buttons[0].pressed);
    if (gp.buttons[2] && gp.buttons[2].pressed && !pollGamepad._e) tryInteract();
    pollGamepad._e = !!(gp.buttons[2] && gp.buttons[2].pressed);
    if (gp.buttons[3] && gp.buttons[3].pressed && !pollGamepad._f) toggleTorch();
    pollGamepad._f = !!(gp.buttons[3] && gp.buttons[3].pressed);
  }

  return {
    keys, touch, isTouch, requestLock, pollGamepad,
    setStarted(v) {
      started = v;
      if (hint) hint.style.display = started && !locked && !isTouch && hint.dataset.needed === '1' ? 'block' : 'none';
    },
    getStarted() { return started; },
    isLocked() { return locked; },
  };
}
