import { chromium } from 'playwright';

export const LAUNCH = {
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-swiftshader'],
};

export async function openGame(url) {
  const browser = await chromium.launch(LAUNCH);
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
  return { browser, page, consoleErrors, pageErrors, tEnterCard, tInteractive };
}

export function assertNoErrors(consoleErrors, pageErrors) {
  if (consoleErrors.length || pageErrors.length) {
    throw new Error('errors: ' + JSON.stringify({ consoleErrors, pageErrors }));
  }
}
