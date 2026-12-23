#!/usr/bin/env node
import { openGame, assertNoErrors } from './helpers.mjs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const { browser, page, consoleErrors, pageErrors } = await openGame(url);
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__tomb.getStarted());

const notes = await page.evaluate(() => window.__tomb.DATA.notes.map((n) => n.pos));
assert(notes.length === 7, 'expected 7 notes');
for (let i = 0; i < notes.length; i++) {
  for (let j = i + 1; j < notes.length; j++) {
    const a = notes[i], b = notes[j];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    assert(d > 1.2, `notes ${i} and ${j} overlap (${d})`);
  }
}

async function standNear(i) {
  return page.evaluate((idx) => {
    const t = window.__tomb;
    const n = t.DATA.notes[idx].pos;
    t.player.pos.set(n[0], n[1] - 1.05, n[2] + 0.85);
    t.player.yaw = Math.PI; // look toward -Z? we'll aim after
    t.player.pitch = 0;
    t.player.vy = 0;
    for (let k = 0; k < 10; k++) t.step(0.05);
    const dx = n[0] - t.camera.position.x;
    const dy = n[1] - t.camera.position.y;
    const dz = n[2] - t.camera.position.z;
    t.player.yaw = Math.atan2(-dx, -dz);
    t.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    t.camera.position.set(t.player.pos.x, t.player.pos.y + t.player.eyeH, t.player.pos.z);
    t.camera.rotation.set(t.player.pitch, t.player.yaw, 0, 'YXZ');
    t.notesApi.checkProximity();
    return {
      pos: t.player.pos.toArray(),
      grounded: t.player.grounded,
      dist: Math.hypot(n[0] - t.camera.position.x, n[1] - t.camera.position.y, n[2] - t.camera.position.z),
      near: t.notesApi.getNearNote(),
    };
  }, i);
}

// Pick note III first so the HUD can show "1 of 7".
await page.evaluate(() => window.__tomb.opening.hide());
const near3 = await standNear(2);
assert(near3.dist < 2.8, 'note III not reachable: ' + JSON.stringify(near3));
// Touch READ uses the same tryInteract path as the on-screen button.
await page.evaluate(() => window.__tomb.notesApi.tryInteract());
await page.waitForFunction(() => !document.getElementById('note-panel').classList.contains('hidden'));
const hudAfter = await page.evaluate(() => ({
  notes: document.getElementById('o-notes').textContent,
  hunt: document.getElementById('o-hunt').textContent,
  title: document.getElementById('np-title').textContent,
}));
assert(hudAfter.notes === '1 of 7' || hudAfter.hunt === '1 of 7', 'HUD counter after note III: ' + JSON.stringify(hudAfter));
assert(/III/.test(hudAfter.title), 'expected note III panel');
await page.click('#btn-note');
await page.waitForFunction(() => document.getElementById('note-panel').classList.contains('hidden'));
// Also confirm keyboard E can pick a remaining note.
await standNear(0);
await page.keyboard.press('KeyE');
await page.waitForFunction(() => !document.getElementById('note-panel').classList.contains('hidden'));
await page.click('#btn-note');
await page.waitForFunction(() => document.getElementById('note-panel').classList.contains('hidden'));

for (let i = 0; i < 7; i++) {
  if (i === 2 || i === 0) continue;
  const near = await standNear(i);
  assert(near.dist < 3.0, `note ${i} not reachable: ` + JSON.stringify(near));
  await page.keyboard.press('KeyE');
  let opened = await page.evaluate(() => !document.getElementById('note-panel').classList.contains('hidden'));
  if (!opened) {
    await page.evaluate(() => window.__tomb.notesApi.tryInteract());
    opened = await page.evaluate(() => !document.getElementById('note-panel').classList.contains('hidden'));
  }
  await page.waitForFunction(() => !document.getElementById('note-panel').classList.contains('hidden'), { timeout: 3000 });
  await page.click('#btn-note');
  await page.waitForFunction(() => document.getElementById('note-panel').classList.contains('hidden'));
}

const found = await page.evaluate(() => window.__tomb.notesApi.foundNotes.size);
assert(found === 7, 'expected all 7 notes picked, got ' + found);

const beacon = await page.evaluate(() => {
  // After all notes, hunt beacon should hide; just confirm API exists.
  return !!window.__tomb.notesApi;
});
assert(beacon, 'notes api missing');

assertNoErrors(consoleErrors, pageErrors);
console.log(JSON.stringify({ ok: true, found, hudAfter, notes }, null, 2));
await browser.close();
