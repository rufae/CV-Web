/**
 * Verificación de FLUIDEZ de la experiencia (ronda 3, Bloque 7).
 *
 * Graba un recorrido completo de scroll (0→100 % y vuelta) con Playwright,
 * mide los tiempos de fotograma por tramo de escena (p50, p95 y frames
 * > 33 ms), y genera una hoja de contactos (1 fotograma cada 0,5 s).
 *
 * Uso: node scripts/verify-motion.mjs <url> <outdir>
 *   p. ej. node scripts/verify-motion.mjs http://127.0.0.1:4173/ docs/screenshots/polish-3
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

import { chromium } from '@playwright/test';

const [url, outDir] = process.argv.slice(2);
if (!url || !outDir) {
  console.error('uso: node scripts/verify-motion.mjs <url> <outdir>');
  process.exit(1);
}
mkdirSync(`${outDir}/video`, { recursive: true });

/** Configuraciones: escritorio/móvil × rueda normal/rápida. */
const CONFIGS = [
  { name: 'desktop-1920-normal', width: 1920, height: 1080, wheel: 130, delay: 120, mobile: false },
  { name: 'desktop-1920-fast', width: 1920, height: 1080, wheel: 600, delay: 50, mobile: false },
  { name: 'mobile-390-normal', width: 390, height: 844, wheel: 70, delay: 120, mobile: true },
  { name: 'mobile-390-fast', width: 390, height: 844, wheel: 320, delay: 50, mobile: true },
];

function stats(frames, scene) {
  const dts = frames
    .filter((f) => f.scene === scene)
    .map((f) => f.dt)
    .sort((a, b) => a - b);
  if (dts.length === 0) return null;
  const q = (p) => dts[Math.min(dts.length - 1, Math.floor(p * dts.length))];
  return {
    n: dts.length,
    p50: Math.round(q(0.5) * 10) / 10,
    p95: Math.round(q(0.95) * 10) / 10,
    over33: dts.filter((d) => d > 33).length,
  };
}

async function scrollRun(page, cfg) {
  const max = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  );
  // Rueda hasta el FINAL real (Lenis suaviza: no basta con contar pasos).
  let guard = 0;
  while ((await page.evaluate(() => window.scrollY)) < max - 8 && guard++ < 500) {
    await page.mouse.wheel(0, cfg.wheel);
    await page.waitForTimeout(cfg.delay);
  }
  await page.waitForTimeout(500);
  guard = 0;
  while ((await page.evaluate(() => window.scrollY)) > 8 && guard++ < 500) {
    await page.mouse.wheel(0, -cfg.wheel);
    await page.waitForTimeout(cfg.delay);
  }
  await page.waitForTimeout(500);
}

async function run(browser, cfg, queryOff, withSheet) {
  const context = await browser.newContext({
    viewport: { width: cfg.width, height: cfg.height },
    isMobile: cfg.mobile,
    hasTouch: cfg.mobile,
    deviceScaleFactor: cfg.mobile ? 2 : 1,
    recordVideo: { dir: `${outDir}/video`, size: { width: 800, height: 450 } },
  });
  const page = await context.newPage();
  const video = page.video();
  const suffix = queryOff ? '?query=0' : '';
  await page.goto(`${url}${suffix}`, { waitUntil: 'load' });
  await page.waitForTimeout(4500); // intro y shaders asentados

  // Colector de tiempos de fotograma con la escena activa en cada frame.
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push({
        dt: now - last,
        scene: Number(document.documentElement.dataset.scene ?? 0),
      });
      last = now;
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  });

  const shots = [];
  if (withSheet) {
    const done = scrollRun(page, cfg);
    let tickShot = 0;
    const timer = setInterval(async () => {
      try {
        tickShot++;
        const b64 = (await page.screenshot({ type: 'png' })).toString('base64');
        shots.push(b64);
      } catch {
        /* la página se está cerrando */
      }
    }, 500);
    await done;
    clearInterval(timer);
  } else {
    await scrollRun(page, cfg);
  }

  const frames = await page.evaluate(() => window.__frames);
  // El vídeo se escribe al cerrar el contexto: se copia con un nombre estable.
  await context.close();
  const videoPath = await video?.path();
  if (videoPath) {
    const name = `${cfg.name}${queryOff ? '-noquery' : ''}`;
    copyFileSync(videoPath, `${outDir}/video/${name}.webm`);
  }
  return { frames, shots };
}

const browser = await chromium.launch();
const report = {};

for (const cfg of CONFIGS) {
  const { frames } = await run(browser, cfg, false, false);
  const perScene = [0, 1, 2, 3, 4, 5].map((s) => stats(frames, s));
  report[cfg.name] = { withQuery: perScene };
  console.log(cfg.name, JSON.stringify(perScene));
}

// A/B: la misma configuración de escritorio sin la consulta.
const ab = { ...CONFIGS[0], name: 'desktop-1920-normal' };
const { frames: framesNoQuery } = await run(browser, ab, true, false);
report['desktop-1920-normal'].withoutQuery = [0, 1, 2, 3, 4, 5].map((s) =>
  stats(framesNoQuery, s),
);
console.log('desktop-1920-normal sin consulta', JSON.stringify(report['desktop-1920-normal'].withoutQuery));

// Hoja de contactos: escritorio (rueda normal). Un fotograma cada 0,5 s.
const { shots } = await run(browser, CONFIGS[0], false, true);
if (shots.length > 0) {
  const sheet = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const cells = shots
    .map(
      (b64, i) =>
        `<figure><img src="data:image/png;base64,${b64}" /><figcaption>${(i * 0.5).toFixed(1)} s</figcaption></figure>`,
    )
    .join('');
  await sheet.setContent(
    `<style>
      body { margin: 0; background: #05070d; color: #94a3b8; font: 12px ui-monospace, monospace; }
      main { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 8px; }
      figure { margin: 0; }
      img { width: 100%; display: block; border: 1px solid #1e293b; }
      figcaption { padding: 2px 0 6px; }
    </style><main>${cells}</main>`,
  );
  await sheet.screenshot({ path: `${outDir}/contact-sheet-desktop.png`, fullPage: true });
  await sheet.close();
  console.log(`hoja de contactos: ${shots.length} fotogramas`);
}

writeFileSync(`${outDir}/frame-timings.json`, JSON.stringify(report, null, 2));
await browser.close();
console.log(`informe en ${outDir}/frame-timings.json`);
