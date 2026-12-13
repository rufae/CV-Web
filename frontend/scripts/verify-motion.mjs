/**
 * Verificación de FLUIDEZ de la experiencia (ronda 4, Bloque 2).
 *
 * Graba un recorrido completo de scroll (0→100 % y vuelta) con Playwright,
 * mide los tiempos de fotograma por tramo de escena (p50, p95 y frames
 * > 33 ms), recoge la sonda `window.__perf` (FPS, DPR, tier, draw calls,
 * triángulos) y genera una hoja de contactos (1 fotograma cada 0,5 s).
 *
 * DOS entornos, separados en la salida:
 *   · por defecto: Chromium headless con SwiftShader (referencia de CI)
 *   · --gpu:       Chromium con aceleración real (ventana visible; requiere
 *                  sesión gráfica). Usa el MISMO build y la misma URL.
 *
 * Uso: node scripts/verify-motion.mjs <url> <outdir> [--gpu]
 *   software: node scripts/verify-motion.mjs http://127.0.0.1:4173/ ../docs/screenshots/polish-4/motion-software
 *   gpu:      node scripts/verify-motion.mjs http://127.0.0.1:4173/ ../docs/screenshots/polish-4/motion-gpu --gpu
 *
 * Flags de la app que aprovecha: `?perf=1` (HUD + window.__perf) en las
 * carreras de medida, `?query=0` y `?points=0` para los A/B de coste.
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

import { chromium } from '@playwright/test';

const [url, outDir, ...flags] = process.argv.slice(2);
if (!url || !outDir) {
  console.error('uso: node scripts/verify-motion.mjs <url> <outdir> [--gpu]');
  process.exit(1);
}
const gpu = flags.includes('--gpu');
const ENV = gpu ? 'gpu' : 'software';
mkdirSync(`${outDir}/video`, { recursive: true });

/** Flags de Chromium para aceleración real (solo con --gpu). */
const GPU_ARGS = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'];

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

/**
 * @param variant sufijo de query (?query=0 | ?points=0 | '')
 * @param withSheet genera la hoja de contactos (sin HUD para no ensuciarla)
 */
async function run(browser, cfg, { variant = '', withSheet = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: cfg.width, height: cfg.height },
    isMobile: cfg.mobile,
    hasTouch: cfg.mobile,
    deviceScaleFactor: cfg.mobile ? 2 : 1,
    recordVideo: { dir: `${outDir}/video`, size: { width: 800, height: 450 } },
  });
  const page = await context.newPage();
  const video = page.video();
  // El HUD solo en las carreras de medida (no en la hoja de contactos).
  const perfFlag = withSheet ? '' : 'perf=1';
  const query = [perfFlag, variant.replace(/^\?/, '')].filter(Boolean).join('&');
  await page.goto(`${url}${query ? `?${query}` : ''}`, { waitUntil: 'load' });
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
  const perf = await page.evaluate(() => window.__perf ?? null);
  const dpr = await page.evaluate(
    () => document.querySelector('canvas')?.width / window.innerWidth ?? null,
  );
  // El vídeo se escribe al cerrar el contexto: se copia con un nombre estable.
  await context.close();
  const videoPath = await video?.path();
  if (videoPath) {
    const name = `${cfg.name}${variant ? variant.replace(/[?=]/g, '-') : ''}`;
    copyFileSync(videoPath, `${outDir}/video/${name}.webm`);
  }
  return { frames, shots, perf, dpr };
}

const browser = await chromium.launch({
  headless: !gpu,
  args: gpu ? GPU_ARGS : [],
});
const report = { env: ENV, url, at: new Date().toISOString(), configs: {} };

// Identidad del entorno (prueba de con qué rasterizador se midió).
{
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'load' });
  report.gl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (gl === null) return 'sin WebGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext === null ? gl.getParameter(gl.RENDERER) : gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  });
  await page.close();
  console.log(`entorno ${ENV}: ${report.gl}`);
}

for (const cfg of CONFIGS) {
  const { frames, perf, dpr } = await run(browser, cfg);
  const perScene = [0, 1, 2, 3, 4, 5].map((s) => stats(frames, s));
  report.configs[cfg.name] = { withQuery: perScene, perf, dprEffective: dpr };
  console.log(cfg.name, JSON.stringify(perScene), JSON.stringify(perf));
}

// A/B de coste: la MISMA configuración sin la consulta y sin la nube.
for (const variant of ['?query=0', '?points=0']) {
  const { frames, perf } = await run(browser, CONFIGS[0], { variant });
  const key = variant === '?query=0' ? 'withoutQuery' : 'withoutPoints';
  report.configs['desktop-1920-normal'][key] = [0, 1, 2, 3, 4, 5].map((s) =>
    stats(frames, s),
  );
  report.configs['desktop-1920-normal'][`${key}Perf`] = perf;
  console.log(`desktop-1920-normal ${variant}`, JSON.stringify(report.configs['desktop-1920-normal'][key]));
}

// Hoja de contactos: escritorio (rueda normal), sin HUD.
const { shots } = await run(browser, CONFIGS[0], { withSheet: true });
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
console.log(`informe (${ENV}) en ${outDir}/frame-timings.json`);
