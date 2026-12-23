import * as THREE from 'three';
import { $ } from './hud.js';
import { parchment, blip } from './audio.js';

export function createNotes(scene, DATA, camera, player, foundChambers, updateHUDFn, bannerFn) {
  const noteMeshes = [];
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 64;
  const gx = glowC.getContext('2d');
  const grad = gx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,220,140,0.9)'); grad.addColorStop(1, 'rgba(255,220,140,0)');
  gx.fillStyle = grad; gx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowC);
  const pg = new THREE.PlaneGeometry(0.55, 0.75);
  const notes = DATA.notes;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const grp = new THREE.Group();
    const paper = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({
      color: 0xe8d9a0, side: THREE.DoubleSide,
    }));
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8,
    }));
    spr.scale.set(2.2, 2.2, 1);
    grp.add(paper); grp.add(spr);
    grp.position.set(n.pos[0], n.pos[1], n.pos[2]);
    grp.userData.i = i;
    grp.userData.base = n.pos[1];
    grp.userData.ph = i * 0.9;
    scene.add(grp); noteMeshes.push(grp);
  }

  const foundNotes = new Set();
  let nearNote = -1, gameWon = false;
  const t0 = performance.now();
  const _v = new THREE.Vector3(), _f = new THREE.Vector3();
  const promptEl = $('prompt');
  const promptText = $('prompt-text');
  const notePanel = $('note-panel');

  function tryInteract() {
    if (!notePanel.classList.contains('hidden')) { closeNote(); return; }
    if (nearNote >= 0 && !foundNotes.has(nearNote)) openNote(nearNote);
  }
  function openNote(i) {
    const n = notes[i];
    $('np-kicker').textContent = 'Field note ' + (i + 1) + ' of 7';
    $('np-title').textContent = n.title;
    $('np-text').textContent = n.text;
    notePanel.classList.remove('hidden');
    document.exitPointerLock && document.exitPointerLock();
    foundNotes.add(i);
    scene.remove(noteMeshes[i]);
    parchment();
    updateHUDFn();
  }
  function closeNote() {
    notePanel.classList.add('hidden');
    if (foundNotes.size === notes.length && !gameWon) {
      gameWon = true;
      const s = Math.floor((performance.now() - t0) / 1000);
      $('win-stats').textContent =
        'All seven notes recovered in ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · ' +
        foundChambers.size + ' of 7 chambers found';
      setTimeout(() => $('win').classList.remove('hidden'), 600);
    }
  }
  $('btn-note').onclick = () => { blip(520, 0.07, 0.1); closeNote(); };
  $('btn-roam').onclick = () => { $('win').classList.add('hidden'); };

  function checkProximity() {
    camera.getWorldDirection(_f);
    nearNote = -1;
    let best = 2.6;
    for (let i = 0; i < noteMeshes.length; i++) {
      if (foundNotes.has(i)) continue;
      const p = notes[i].pos;
      _v.set(p[0] - camera.position.x, p[1] - camera.position.y, p[2] - camera.position.z);
      const d = _v.length();
      if (d < best) {
        _v.multiplyScalar(1 / d);
        if (_v.dot(_f) > 0.5) { best = d; nearNote = i; }
      }
    }
    if (nearNote >= 0) {
      promptText.textContent = 'Read field note — ' + notes[nearNote].title;
      promptEl.style.display = 'block';
    } else promptEl.style.display = 'none';

    const chambers = DATA.chambers;
    for (let i = 0; i < chambers.length; i++) {
      const c = chambers[i];
      if (foundChambers.has(c.name)) continue;
      const dx = c.center[0] - player.pos.x;
      const dy = c.center[1] - (player.pos.y + 1);
      const dz = c.center[2] - player.pos.z;
      if (dx * dx + dz * dz < c.r * c.r && Math.abs(dy) < 5) {
        foundChambers.add(c.name);
        bannerFn(c.name, c.fact);
        updateHUDFn();
      }
    }
  }

  function animateNotes(now) {
    for (let i = 0; i < noteMeshes.length; i++) {
      if (foundNotes.has(i)) continue;
      const g = noteMeshes[i];
      g.position.y = g.userData.base + Math.sin(now * 0.002 + g.userData.ph) * 0.12;
      g.rotation.y = now * 0.001 + g.userData.ph;
    }
  }

  return {
    noteMeshes, foundNotes, tryInteract, checkProximity, animateNotes, openNote, closeNote,
    getNearNote: () => nearNote,
    getNearDist: () => {
      if (nearNote < 0) return 1e9;
      const p = notes[nearNote].pos;
      return Math.hypot(p[0] - camera.position.x, p[1] - camera.position.y, p[2] - camera.position.z);
    },
  };
}
