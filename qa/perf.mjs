#!/usr/bin/env node
import fs from 'node:fs';
import { openGame, assertNoErrors } from './helpers.mjs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const out = process.argv[3] || '/tmp/tomb-pass2-perf.json';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const { browser, page, consoleErrors, pageErrors, tEnterCard, tInteractive } = await openGame(url);
assert(tEnterCard < 1500, 'Enter card slower than 1.5 s: ' + tEnterCard);

await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__tomb.getStarted());
await page.waitForTimeout(400);

const heap0 = await page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);

// 20 s scripted walk in game time: spawn -> Grand Gallery -> King's Chamber.
const walk = await page.evaluate(async () => {
  const t = window.__tomb;
  const path = [
    [7.29, -68.5],
    [7.30, -57.9],
    [7.30, -20.0],
    [7.30, -5.0],
    [2.50, 11.0],
  ];
  const samples = [];
  let wp = 1;
  const dt = 1 / 30;
  const steps = 20 * 30;
  for (let i = 0; i < steps; i++) {
    const target = path[Math.min(wp, path.length - 1)];
    const dx = target[0] - t.player.pos.x;
    const dz = target[1] - t.player.pos.z;
    t.player.yaw = Math.atan2(-dx, -dz);
    t.inputKeys = t.inputKeys || {};
    // Drive the same mover the render loop uses.
    const keys = { KeyW: true };
    // step() calls movePlayer, which reads the live key map. Hold W via the real map:
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    if (t.player.pos.y > 20) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
    t.step(dt);
    if (Math.hypot(dx, dz) < 1.4 && wp < path.length - 1) wp++;
    if (i % 30 === 0) {
      samples.push({
        t: i / 30,
        pos: t.player.pos.toArray(),
        draws: t.renderer.info.render.calls,
        tris: t.renderer.info.render.triangles,
        wp,
      });
    }
  }
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  return { samples, end: t.player.pos.toArray(), wp };
});

// Wall-clock FPS sample at the end pose.
const fpsSample = await page.evaluate(async () => {
  const r = window.__tomb.renderer;
  let frames = 0;
  const start = performance.now();
  await new Promise((resolve) => {
    const loop = (now) => {
      frames++;
      if (now - start >= 2000) resolve();
      else requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  return {
    fps: frames / 2,
    draws: r.info.render.calls,
    tris: r.info.render.triangles,
  };
});

const heap1 = await page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
const heapGrowthMB = (heap1 - heap0) / 1048576;

assert(fpsSample.draws < 150, 'draw calls ' + fpsSample.draws);
assert(fpsSample.tris < 150000, 'triangles ' + fpsSample.tris);

assertNoErrors(consoleErrors, pageErrors);

const result = {
  renderer: 'headless Chromium + SwiftShader (not a 1080p laptop GPU)',
  tEnterCardMs: tEnterCard,
  tInteractiveFrameMs: tInteractive,
  fps: Number(fpsSample.fps.toFixed(2)),
  draws: fpsSample.draws,
  tris: fpsSample.tris,
  heapGrowthMB: Number(heapGrowthMB.toFixed(2)),
  walkEnd: walk.end,
  walkWaypoint: walk.wp,
  samples: walk.samples,
};
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
