import { $ } from './hud.js';

export const PLUG_WIDTH_M = 1.05664;
export const PLUG_WIDTH_IN = 41.6;
export const PASSAGE_WIDTH_M = 1.03632;
export const PASSAGE_WIDTH_IN = 40.8;
export const UPPER_PLUG_MIN = 1.030;
export const UPPER_PLUG_MAX = 1.035;

export const OPENING_SPAWN = {
  pos: [7.29, 8.85, -68.55],
  yaw: 0, // look toward -Z, facing the granite plugs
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
  function toggle() {
    if (open) hide();
    else show();
  }

  $('btn-measure')?.addEventListener('click', hide);

  function updatePrompt(nearNote) {
    const pr = $('prompt');
    const q = $('plug-question');
    if (q) q.style.display = nearPlugs(player) && !open ? 'block' : 'none';
    if (nearPlugs(player) && nearNote !== 2) {
      $('prompt-text').textContent = 'Measure plug vs. passage width';
      pr.style.display = 'block';
      return true;
    }
    return false;
  }

  function tryMeasure(nearNote) {
    if (open) { hide(); return true; }
    if (nearPlugs(player) && nearNote !== 2) { show(); return true; }
    return false;
  }

  return { show, hide, toggle, updatePrompt, tryMeasure, isOpen: () => open };
}
