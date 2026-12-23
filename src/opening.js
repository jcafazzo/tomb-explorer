import { $ } from './hud.js';
import {
  PLUG_WIDTH_M, PASSAGE_WIDTH_M, UPPER_PLUG_MIN, UPPER_PLUG_MAX, clearanceFor,
} from './plugfit.js';

export {
  PLUG_WIDTH_M, PASSAGE_WIDTH_M, UPPER_PLUG_MIN, UPPER_PLUG_MAX, clearanceFor,
};

export const OPENING_SPAWN = {
  pos: [7.29, 8.85, -68.55],
  yaw: 0,
  pitch: -0.38,
};

export function nearPlugs(player) {
  const dx = player.pos.x - 7.29;
  const dz = player.pos.z + 72.5;
  return dx * dx + dz * dz < 36 && player.pos.y > 4 && player.pos.y < 12;
}

export function createOpening(player) {
  const panel = $('measure');
  let open = false;

  function show() {
    if (!panel) return;
    panel.classList.remove('hidden');
    open = true;
    document.exitPointerLock && document.exitPointerLock();
  }
  function hide() {
    if (!panel) return;
    panel.classList.add('hidden');
    open = false;
  }

  $('btn-measure')?.addEventListener('click', hide);

  function updatePrompt(nearNote, nearDist = 1e9) {
    const pr = $('prompt');
    const q = $('plug-question');
    if (q) q.style.display = nearPlugs(player) && !open ? 'block' : 'none';
    if (nearPlugs(player) && (nearNote < 0 || nearDist > 1.35)) {
      $('prompt-text').textContent = 'Measure plug vs. passage width';
      pr.style.display = 'block';
      return true;
    }
    return false;
  }

  function tryMeasure(nearNote, nearDist = 1e9) {
    if (open) { hide(); return true; }
    if (nearPlugs(player) && (nearNote < 0 || nearDist > 1.35)) { show(); return true; }
    return false;
  }

  return { show, hide, updatePrompt, tryMeasure, isOpen: () => open };
}
