#!/usr/bin/env node
import { clearanceFor, officialPlugFit, PLUG_WIDTH_M, PASSAGE_WIDTH_M, UPPER_PLUG_MIN, UPPER_PLUG_MAX } from '../src/plugfit.js';
import { openGame, assertNoErrors } from './helpers.mjs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Unit checks, including a deliberate negative case.
const petrie = clearanceFor(PLUG_WIDTH_M, PASSAGE_WIDTH_M);
assert(Math.abs(petrie.plugWidth - 1.05664) < 1e-9, 'plug width');
assert(Math.abs(petrie.passageWidth - 1.03632) < 1e-9, 'passage width');
assert(petrie.fits === false, 'Petrie plug must not fit the 1.03632 m passage');
assert(petrie.clearance < 0, 'Petrie clearance should be negative');

const legonMin = clearanceFor(UPPER_PLUG_MIN, PASSAGE_WIDTH_M);
const legonMax = clearanceFor(UPPER_PLUG_MAX, PASSAGE_WIDTH_M);
assert(legonMin.fits === true, 'Legon 1.030 m should fit');
assert(legonMax.fits === true, 'Legon 1.035 m should fit');

const official = officialPlugFit();
assert(official.petrie.fits === false, 'official Petrie check');

// Negative / failing case: a 1.10 m plug is wider than the passage.
const tooWide = clearanceFor(1.10, PASSAGE_WIDTH_M);
assert(tooWide.fits === false, '1.10 m plug must fail');
let threw = false;
try { clearanceFor('nope', 1); } catch { threw = true; }
assert(threw, 'non-numeric widths must throw');

const { browser, page, consoleErrors, pageErrors } = await openGame(url);
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__tomb.getStarted());
await page.keyboard.press('KeyE');
await page.waitForFunction(() => !document.getElementById('measure').classList.contains('hidden'));
const overlay = await page.locator('#measure').innerText();
assert(overlay.includes('1.05664'), 'overlay missing plug width');
assert(overlay.includes('1.03632'), 'overlay missing passage width');
assert(overlay.includes('1.030'), 'overlay missing Legon range');
assert(/not proof of construction/i.test(overlay), 'overlay must label the comparison');

const runtime = await page.evaluate(() => window.__tomb.officialPlugFit());
assert(runtime.petrie.fits === false, 'runtime Petrie check');

assertNoErrors(consoleErrors, pageErrors);
console.log(JSON.stringify({
  ok: true,
  petrie,
  legonMin,
  legonMax,
  negative: tooWide,
  overlayHasWidths: true,
}, null, 2));
await browser.close();
