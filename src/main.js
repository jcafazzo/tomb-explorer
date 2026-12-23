import * as THREE from 'three';
import { loadWorld } from './data.js';
import { loadAo } from './ao.js';
import { createRenderer, createSceneAndCamera, bindResize } from './renderer.js';
import { createPlaceholderMaterials, generateProceduralTextures, applyProceduralMaps } from './materials.js';
import { addSky } from './sky.js';
import { addLighting } from './lighting.js';
import { addGround, createWorldBuilder } from './world.js';
import { buildColliders, inInterior } from './collision.js';
import { createPlayer, createCollider } from './player.js';
import { createTorch } from './torch.js';
import { unlockAudio, blip, toggleMute, footstep, setInteriorMix } from './audio.js';
import { createNotes } from './notes.js';
import { $, updateHUD, banner, createPerfHud, setStreamProgress, showError } from './hud.js';
import { createInput } from './input.js';
import { createFx } from './fx.js';
import { createOpening, OPENING_SPAWN } from './opening.js';
import { officialPlugFit, clearanceFor } from './plugfit.js';

window.__gameBooted = false;
window.__errShown = false;
window.__enterReady = false;

function err(m) { showError(m); }

function surfaceAt(player) {
  if (!inInterior(player.pos.x, player.pos.z) && player.pos.y < 1.2) return 'sand';
  if (player.pos.y > 42 && player.pos.x < 6) return 'granite';
  if (player.pos.y > 42.5 && player.pos.y < 46 && player.pos.z > 2 && player.pos.z < 7) return 'granite';
  return 'stone';
}

(async () => {
  try {
    $('start').classList.remove('hidden');
    $('load').style.display = 'none';

    const renderer = createRenderer($('app'), err);
    const { scene, camera } = createSceneAndCamera();
    bindResize(renderer, camera);
    const { sunPos } = addSky(scene, renderer);
    const lighting = addLighting(scene, sunPos);
    const { MAT } = createPlaceholderMaterials();
    const ground = addGround(scene, null);
    const perf = createPerfHud(renderer);

    const DATA = await loadWorld();
    DATA.spawn = OPENING_SPAWN;
    const aoData = await loadAo();

    const player = createPlayer(DATA.spawn);
    const torchSys = createTorch(scene, player);
    const foundChambers = new Set();
    const fx = createFx(scene, camera);
    const opening = createOpening(player);

    let notesApi = null;
    const hudUpdate = () => updateHUD(
      notesApi ? notesApi.foundNotes.size : 0, DATA.notes.length,
      foundChambers.size, DATA.chambers.length,
    );

    const input = createInput(
      renderer, player,
      () => {
        if (opening.tryMeasure(notesApi ? notesApi.getNearNote() : -1, notesApi ? notesApi.getNearDist() : 1e9)) return;
        notesApi && notesApi.tryInteract();
      },
      () => torchSys.toggleTorch(),
    );
    addEventListener('keydown', (e) => { if (e.code === 'KeyM') toggleMute(); });

    const world = createWorldBuilder(scene, DATA, MAT, aoData);
    await world.buildInterior(() => {});
    const collision = await buildColliders(DATA, () => {});
    const mover = createCollider(collision, player, input.keys, input.touch, camera);

    for (let i = 0; i < 8; i++) mover.collide(0.05);
    player.vy = 0;
    player.grounded = true;
    player.lastSafeX = player.pos.x;
    player.lastSafeY = player.pos.y;
    player.lastSafeZ = player.pos.z;
    DATA.spawn.pos[0] = player.pos.x;
    DATA.spawn.pos[1] = player.pos.y;
    DATA.spawn.pos[2] = player.pos.z;

    notesApi = createNotes(
      scene, DATA, camera, player, foundChambers, hudUpdate,
      (name, fact) => banner(name, fact, blip),
    );

    const pointerDir = new THREE.Vector3();
    const glowC = document.createElement('canvas'); glowC.width = glowC.height = 64;
    const gx = glowC.getContext('2d');
    const gg = gx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gg.addColorStop(0, 'rgba(255,226,160,0.95)');
    gg.addColorStop(1, 'rgba(255,226,160,0)');
    gx.fillStyle = gg; gx.fillRect(0, 0, 64, 64);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowC), color: 0xffe2a0, transparent: true, opacity: 0.9, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    beacon.scale.set(0.85, 0.85, 1);
    scene.add(beacon);
    const pointer = new THREE.ArrowHelper(
      pointerDir.set(0, 0.2, 1).normalize(),
      new THREE.Vector3(player.pos.x, player.pos.y + 1.05, player.pos.z),
      1.15, 0xf0d48a, 0.22, 0.12,
    );
    scene.add(pointer);

    camera.position.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

    let started = false;
    let last = performance.now(), elapsed = 0;
    let stepT = 0;
    let entered = false;
    let lastSecond = -1;
    const timeEl = $('m-time');
    const notePanel = $('note-panel');
    const winEl = $('win');
    const note3 = DATA.notes[2].pos;

    async function enterGame() {
      if (entered) return;
      if (!window.__enterReady) {
        $('enter-spin').style.display = 'inline-block';
        return;
      }
      entered = true;
      unlockAudio();
      blip(262, 0.15, 0.1, 'triangle');
      $('start').classList.add('hidden');
      $('hud').style.display = 'block';
      started = true;
      input.setStarted(true);
      if (!input.isTouch) input.requestLock();
    }

    $('btn-enter').onclick = () => { enterGame(); };
    $('start').addEventListener('click', (e) => {
      if (e.target.id === 'btn-enter' || e.target.closest('#btn-enter') || e.target.id === 'start') enterGame();
    });
    addEventListener('keydown', (e) => {
      if (!started && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        enterGame();
      }
    });
    addEventListener('touchend', () => { if (!started) enterGame(); }, { passive: true });

    function frame() {
      requestAnimationFrame(frame);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (started) input.pollGamepad();
      if (started && notePanel.classList.contains('hidden') && winEl.classList.contains('hidden') && !opening.isOpen()) {
        const px = player.pos.x, pz = player.pos.z;
        mover.movePlayer(dt);
        notesApi.checkProximity();
        opening.updatePrompt(notesApi.getNearNote(), notesApi.getNearDist());
        elapsed += dt;
        const s = Math.floor(elapsed);
        if (s !== lastSecond) {
          lastSecond = s;
          timeEl.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
        }
        const moved = Math.hypot(player.pos.x - px, player.pos.z - pz);
        if (player.grounded && moved > 0.01) {
          stepT += dt;
          if (stepT > 0.38) { stepT = 0; footstep(surfaceAt(player)); }
        }
        const hunting = !notesApi.foundNotes.has(2);
        pointer.visible = hunting;
        beacon.visible = hunting;
        const nb = $('note-beacon');
        if (nb) nb.style.display = hunting && started ? 'block' : 'none';
        if (hunting) {
          pointer.position.set(player.pos.x, player.pos.y + 1.05, player.pos.z);
          pointerDir.set(note3[0] - player.pos.x, note3[1] - (player.pos.y + 1.05), note3[2] - player.pos.z).normalize();
          pointer.setDirection(pointerDir);
          beacon.position.set(
            player.pos.x + pointerDir.x * 2.1,
            player.pos.y + 1.2 + pointerDir.y * 2.1,
            player.pos.z + pointerDir.z * 2.1,
          );
          const pulse = 0.7 + 0.18 * Math.sin(now * 0.006);
          beacon.scale.set(pulse, pulse, 1);
        }
      }
      notesApi.animateNotes(now);
      torchSys.updateTorch(dt, camera);
      lighting.update(player, camera, player.torch);
      fx.update(now * 0.001, player, player.torch);
      world.updateCulling(camera, player);
      setInteriorMix(inInterior(player.pos.x, player.pos.z) || player.pos.y > 3);
      renderer.render(scene, camera);
      perf.tick();
    }

    hudUpdate();
    window.__enterReady = true;
    window.__gameBooted = true;
    window.__tomb = {
      DATA, player, camera, renderer, scene, world, collision, opening, notesApi,
      getStarted: () => started,
      enterGame,
      clearanceFor,
      officialPlugFit,
      step(dt) { mover.movePlayer(dt); notesApi.checkProximity(); },
    };
    frame();

    generateProceduralTextures().then((TEX) => {
      applyProceduralMaps(MAT, TEX);
      if (TEX.sand) {
        ground.material.map = TEX.sand.map;
        ground.material.roughnessMap = TEX.sand.roughnessMap;
        ground.material.bumpMap = TEX.sand.bumpMap;
        ground.material.needsUpdate = true;
      }
      world.refreshMaterials();
    }).catch(() => {});

    setStreamProgress(0);
    world.streamExterior((f) => setStreamProgress(f)).then(() => setStreamProgress(1));
  } catch (e) {
    err('The game hit a problem while starting: ' + ((e && e.message) || e));
    throw e;
  }
})();
