/**
 * Capturas oficiales de las 6 escenas con /api/status mockeado.
 *
 * Uso: node scripts/capture-scenes.mjs <url> <outdir>
 *   p. ej. node scripts/capture-scenes.mjs http://localhost:4173/ ../docs/screenshots/polish-3
 *
 * Genera: 6 escenas × 4 tamaños (oscuro, estado en línea GPU), 6 con el
 * estado de respaldo (Dell atendiendo), 2 sin conexión (escenas 2 y 5) y 12
 * de versión simple (claro y oscuro) a 1440×900.
 */
import { mkdirSync } from 'node:fs';

import { chromium } from '@playwright/test';

const [url, outDir] = process.argv.slice(2);
if (!url || !outDir) {
  console.error('uso: node scripts/capture-scenes.mjs <url> <outdir>');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const STATUS = {
  online: {
    llm: 'online',
    tier: 'gpu',
    p50_ms: 840,
    p95_ms: 25613,
    samples: 24,
    providers: [
      { name: 'tower', state: 'up' },
      { name: 'dell', state: 'up' },
    ],
  },
  backup: {
    llm: 'online',
    tier: 'cpu',
    p50_ms: 9800,
    p95_ms: 15400,
    samples: 30,
    providers: [
      { name: 'tower', state: 'up' },
      { name: 'dell', state: 'up' },
    ],
  },
  offline: {
    llm: 'offline',
    tier: 'cpu',
    p50_ms: null,
    p95_ms: null,
    samples: 0,
    providers: [
      { name: 'tower', state: 'down' },
      { name: 'dell', state: 'down' },
    ],
  },
};

const browser = await chromium.launch();

async function withStatus(status, fn) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.route('**/api/status', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(status) }),
  );
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(5500);
  // La intro (≤2,5 s) ya terminó: se captura el estado en reposo.
  await page
    .waitForFunction(() => document.documentElement.dataset.intro !== 'running')
    .catch(() => {});
  await fn(page);
  await page.close();
}

async function captureScenes(page, tag) {
  for (let i = 0; i < 6; i++) {
    await page.evaluate((idx) => {
      const el = document.getElementById(`scene-${idx}`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      window.scrollTo({
        top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2,
        behavior: 'instant',
      });
    }, i);
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${outDir}/${tag}-scene-${i}.png` });
  }
}

// 1) Oscuro con estado EN LÍNEA (principal GPU) en 4 tamaños
for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [768, 1024],
  [390, 844],
]) {
  await withStatus(STATUS.online, async (page) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    await captureScenes(page, `dark-${width}x${height}`);
  });
}

// 2) Estado RESPALDO (Dell atiende) en 1440
await withStatus(STATUS.backup, (page) => captureScenes(page, 'dark-respaldo-dell-1440x900'));

// 3) SIN CONEXIÓN (caso aparte): escenas 2 y 5
await withStatus(STATUS.offline, async (page) => {
  for (const i of [2, 5]) {
    await page.evaluate((idx) => {
      const el = document.getElementById(`scene-${idx}`);
      const r = el.getBoundingClientRect();
      window.scrollTo({
        top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2,
        behavior: 'instant',
      });
    }, i);
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${outDir}/dark-sin-conexion-1440x900-scene-${i}.png` });
  }
});

// 4) Versión simple: claro y oscuro en 1440
for (const theme of ['light', 'dark']) {
  await withStatus(STATUS.online, async (page) => {
    await page.getByRole('button', { name: /versión simple/i }).click();
    await page.waitForTimeout(900);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if ((theme === 'dark') !== isDark) {
      await page.getByRole('button', { name: /tema (oscuro|claro)/i }).click();
      await page.waitForTimeout(600);
    }
    await captureScenes(page, `simple-${theme}-1440x900`);
  });
}

console.log(`capturas de la ronda 4 en ${outDir}`);
await browser.close();
