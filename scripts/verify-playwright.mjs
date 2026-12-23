#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const outDir = process.argv[3] || '/opt/cursor/artifacts';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const consoleErrors = [];
const pageErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => pageErrors.push(String(e)));

const t0 = Date.now();
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => {
  const start = document.getElementById('start');
  return start && !start.classList.contains('hidden');
}, { timeout: 15000 });
const tEnterCard = Date.now() - t0;
await page.waitForFunction(() => window.__gameBooted === true, { timeout: 30000 });
const tInteractive = Date.now() - t0;

await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__tomb && window.__tomb.getStarted(), { timeout: 10000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${outDir}/pass1-opening-junction.png` });

await page.keyboard.press('KeyE');
await page.waitForFunction(() => !document.getElementById('measure').classList.contains('hidden'));
await page.screenshot({ path: `${outDir}/pass1-plug-measure.png` });
await page.keyboard.press('KeyE');

await page.evaluate(() => {
  const t = window.__tomb;
  t.opening.hide();
  t.player.pos.set(7.3, 33.4, -20.5);
  t.player.yaw = 0.05;
  t.player.pitch = 0.12;
});
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/pass1-grand-gallery.png` });

const metrics = await page.evaluate(async () => {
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
    notes: window.__tomb.DATA.notes.length,
    spawn: window.__tomb.player.pos.toArray(),
    heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
  };
});

const result = {
  tEnterCardMs: tEnterCard,
  tInteractiveFrameMs: tInteractive,
  ...metrics,
  consoleErrors,
  pageErrors,
};
fs.writeFileSync(`${outDir}/pass1-metrics.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
if (consoleErrors.length || pageErrors.length || metrics.notes !== 7) process.exit(1);
