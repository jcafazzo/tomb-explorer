import { loadWorld } from './data.js';
import { createRenderer, createSceneAndCamera, bindResize } from './renderer.js';
import { loadParityMaterials } from './materials.js';
import { addParitySky } from './sky.js';
import { addParityLighting } from './lighting.js';
import { addGround, buildInstances } from './world.js';
import { buildColliders } from './collision.js';
import { createPlayer, createCollider, EYE } from './player.js';
import { createTorch } from './torch.js';
import { ac, blip, toggleMute } from './audio.js';
import { createNotes } from './notes.js';
import { $, setLoad, showError, updateHUD, banner } from './hud.js';
import { createInput } from './input.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

window.__gameBooted = false;
window.__errShown = false;

function err(m) { showError(m); }

(async () => {
  try {
    setLoad('loading survey data…');
    const DATA = await loadWorld();
    if (!DATA) { err('Game data failed to load.'); throw new Error('no data'); }

    const renderer = createRenderer($('app'), err);
    const { scene, camera } = createSceneAndCamera();
    bindResize(renderer, camera);

    setLoad('unrolling textures…');
    const { TEX, MAT } = await loadParityMaterials(DATA.textures);
    addParitySky(scene);
    addParityLighting(scene);
    addGround(scene, TEX.sand);

    const player = createPlayer(DATA.spawn);
    const torchSys = createTorch(scene, player);
    const foundChambers = new Set();

    const hudUpdate = () => updateHUD(
      notesApi ? notesApi.foundNotes.size : 0, DATA.notes.length,
      foundChambers.size, DATA.chambers.length,
    );

    let notesApi = null;
    const input = createInput(
      renderer, player,
      () => notesApi && notesApi.tryInteract(),
      () => torchSys.toggleTorch(),
    );
    addEventListener('keydown', (e) => { if (e.code === 'KeyM') toggleMute(); });

    setLoad('shaping stone…');
    const world = await buildInstances(scene, DATA, MAT, (f) => setLoad('shaping stone… ' + Math.round(f * 100) + '%'));
    setLoad('raising the chambers…');
    const collision = await buildColliders(DATA, (f) => setLoad('raising the chambers… ' + Math.round(f * 100) + '%'));
    const mover = createCollider(collision, player, input.keys, input.touch, camera);

    notesApi = createNotes(
      scene, DATA, camera, player, foundChambers, hudUpdate,
      (name, fact) => banner(name, fact, blip),
    );

    let started = false;
    let last = performance.now(), elapsed = 0;

    $('btn-enter').onclick = () => {
      ac(); blip(262, 0.15, 0.1, 'triangle');
      $('start').classList.add('hidden');
      $('hud').style.display = 'block';
      started = true;
      input.setStarted(true);
      if (!input.isTouch) renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
    };

    function frame() {
      requestAnimationFrame(frame);
      const now = performance.now();
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (started && $('note-panel').classList.contains('hidden') && $('win').classList.contains('hidden')) {
        mover.movePlayer(dt);
        notesApi.checkProximity();
        elapsed += dt;
        const s = Math.floor(elapsed);
        $('m-time').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      }
      if (player.pos.y < -80) {
        player.pos.set(...DATA.spawn.pos); player.vy = 0;
      }
      notesApi.animateNotes(now);
      torchSys.updateTorch(dt, camera);
      renderer.render(scene, camera);
    }

    setLoad('lighting the torch…');
    await tick(); await tick();
    hudUpdate();
    $('load').style.display = 'none';
    $('start').classList.remove('hidden');
    camera.position.set(player.pos.x, player.pos.y + EYE, player.pos.z);
    camera.rotation.set(0, player.yaw, 0, 'YXZ');
    window.__gameBooted = true;
    window.__tomb = {
      DATA, player, camera, renderer, scene, world, collision,
      getStarted: () => started,
    };
    frame();
  } catch (e) {
    err('The game hit a problem while starting: ' + ((e && e.message) || e));
    throw e;
  }
})();
