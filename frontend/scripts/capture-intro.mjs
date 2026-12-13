/**
 * Evidencia de la INTRO de apertura (Bloque 4 · ronda 4).
 *
 * Genera, para 1920×1080 y 390×844:
 *   · video/intro-<tamaño>.webm     la intro completa (≤ 2,5 s)
 *   · intro-<tamaño>-<t>s.png       6 fotogramas a 0, 0,5, 1, 1,5, 2 y 2,5 s
 *                                    (contados desde que arranca la intro)
 *   · intro-<tamaño>-skip.png       la misma sesión tras cualquier rueda
 *                                    (la intro se salta al instante)
 *   · intro-<tamaño>-resto.png      la escena 0 en reposo tras la intro
 *
 * Además deja en consola la prueba de que el H1 del DOM existe ANTES de
 * que monte el canvas (el HTML prerenderizado lo sirve el servidor) y de
 * que la intro se salta con cualquier scroll o tecla.
 *
 * Uso: node scripts/capture-intro.mjs <url> <outdir>
 */
import { copyFileSync, mkdirSync } from 'node:fs';

import { chromium } from '@playwright/test';

const [url, outDir] = process.argv.slice(2);
if (!url || !outDir) {
  console.error('uso: node scripts/capture-intro.mjs <url> <outdir>');
  process.exit(1);
}
mkdirSync(`${outDir}/video`, { recursive: true });

const SIZES = [
  { name: '1920x1080', width: 1920, height: 1080, mobile: false },
  { name: '390x844', width: 390, height: 844, mobile: true },
];
const MARKS_MS = [0, 500, 1000, 1500, 2000, 2500];

const browser = await chromium.launch();

for (const size of SIZES) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    isMobile: size.mobile,
    hasTouch: size.mobile,
    deviceScaleFactor: size.mobile ? 2 : 1,
    recordVideo: { dir: `${outDir}/video`, size: { width: size.width, height: size.height } },
  });
  const page = await context.newPage();

  // Prueba 1: el H1 del DOM está en el HTML servido ANTES de cualquier JS.
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  const html = await response?.text();
  const h1InHtml = html !== undefined && /<h1[\s>]/.test(html);
  const canvasAtDcl = await page.evaluate(() => document.querySelector('canvas') !== null);

  // Espera a que la intro arranque (el canvas monta tras el primer idle).
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'running', null, {
    timeout: 20000,
  });
  const startedAt = Date.now();
  for (const mark of MARKS_MS) {
    const wait = startedAt + mark - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    await page.screenshot({ path: `${outDir}/intro-${size.name}-${(mark / 1000).toFixed(1)}s.png` });
  }
  const introMs = await page.evaluate(() => document.documentElement.dataset.introMs);
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, {
    timeout: 8000,
  });

  // Escena 0 en reposo (sin scroll, sin puntero).
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${outDir}/intro-${size.name}-resto.png` });

  // Prueba 2: cualquier rueda salta la intro (sesión nueva, sin recargar).
  await context.close();

  const skipContext = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    isMobile: size.mobile,
    hasTouch: size.mobile,
    deviceScaleFactor: size.mobile ? 2 : 1,
  });
  const skipPage = await skipContext.newPage();
  await skipPage.goto(url, { waitUntil: 'load' });
  await skipPage.waitForFunction(
    () => document.documentElement.dataset.intro === 'running',
    null,
    { timeout: 20000 },
  );
  const beforeSkip = Date.now();
  await skipPage.mouse.wheel(0, 300);
  await skipPage.waitForFunction(
    () => ['skipped', 'done'].includes(document.documentElement.dataset.intro ?? ''),
    null,
    { timeout: 8000 },
  );
  const skipMs = Date.now() - beforeSkip;
  await skipPage.screenshot({ path: `${outDir}/intro-${size.name}-skip.png` });
  await skipContext.close();

  // El vídeo se escribe al cerrar el contexto.
  const video = page.video();
  const videoPath = video === null ? undefined : await video.path().catch(() => undefined);
  if (videoPath !== undefined) {
    copyFileSync(videoPath, `${outDir}/video/intro-${size.name}.webm`);
  }

  console.log(
    `${size.name}: H1 en el HTML=${h1InHtml} · canvas en domcontentloaded=${canvasAtDcl} · ` +
      `intro=${introMs} ms · salto con rueda=${skipMs} ms`,
  );
}

await browser.close();
console.log(`intro capturada en ${outDir}`);
