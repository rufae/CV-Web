/**
 * Identidad de publicación (Bloque 5 · ronda 4): favicon y OG image.
 *
 * Genera, SIN librerías ni peticiones a terceros:
 *   · public/favicon.svg          la consulta (núcleo blanco + halo cian)
 *                                 sobre el fondo de la experiencia
 *   · public/icon-32.png          icono de navegador (PNG fallback)
 *   · public/icon-180.png         apple-touch-icon
 *   · public/icon-512.png         manifest / PWA
 *   · public/og-image.png         1200×630: nombre + rol (de facts.json) y
 *                                 una versión estática de la escena 0
 *
 * Los PNG se rasterizan con Chromium (Playwright, ya presente): el SVG es la
 * fuente única, así que iconos y favicon no pueden divergir.
 *
 * Uso: node scripts/generate-icons.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const facts = JSON.parse(await readFile(fileURLToPath(new URL('../src/content/facts.json', import.meta.url)), 'utf8'));
const name = facts.profile.name;
const role = facts.profile.role;

const BG = '#05070D';
const CYAN = '#38bdf8';
const CYAN_SOFT = '#7dd3fc';
const TEXT = '#f8fafc';
const MUTED = '#94a3b8';

// ── Fuentes locales (embebidas: la imagen no pide nada a nadie) ────────────
async function fontBase64(file) {
  const path = fileURLToPath(new URL(`../node_modules/@fontsource-variable/${file}`, import.meta.url));
  return (await readFile(path)).toString('base64');
}
const inter = await fontBase64('inter/files/inter-latin-wght-normal.woff2');
const mono = await fontBase64('jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2');

// ── SVG del favicon ────────────────────────────────────────────────────────
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Rafael Castaño">
  <defs>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${CYAN_SOFT}" stop-opacity="0.95"/>
      <stop offset="40%" stop-color="${CYAN}" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="${CYAN}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="${BG}"/>
  <circle cx="14" cy="48" r="1.6" fill="${CYAN}" opacity="0.5"/>
  <circle cx="50" cy="16" r="1.3" fill="${CYAN}" opacity="0.4"/>
  <circle cx="52" cy="46" r="1.1" fill="${CYAN_SOFT}" opacity="0.35"/>
  <circle cx="32" cy="32" r="24" fill="url(#halo)"/>
  <circle cx="32" cy="32" r="7" fill="#ffffff"/>
</svg>
`;

await mkdir(PUBLIC_DIR, { recursive: true });
await writeFile(`${PUBLIC_DIR}/favicon.svg`, faviconSvg.trim());
console.log('favicon.svg');

// ── Nube determinista para la OG image (misma ley que la escena 0) ─────────
function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}
const rnd = makeRng(20260213);
const dots = [];
for (let i = 0; i < 220; i++) {
  const inCluster = rnd() < 0.62;
  const cx = inCluster ? 880 : 600;
  const cy = inCluster ? 300 : 315;
  const spread = inCluster ? 240 : 560;
  const x = cx + (rnd() + rnd() + rnd() - 1.5) * spread;
  const y = cy + (rnd() + rnd() + rnd() - 1.5) * (inCluster ? 170 : 300);
  if (x < 20 || x > 1180 || y < 20 || y > 610) continue;
  const r = inCluster ? 1.6 + rnd() * 2.2 : 1 + rnd() * 1.4;
  const o = inCluster ? 0.35 + rnd() * 0.45 : 0.12 + rnd() * 0.2;
  dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${rnd() < 0.2 ? CYAN_SOFT : CYAN}" opacity="${o.toFixed(2)}"/>`);
}

const ogHtml = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><style>
  @font-face { font-family: 'Inter'; src: url(data:font/woff2;base64,${inter}) format('woff2'); font-weight: 100 900; }
  @font-face { font-family: 'JetBrains'; src: url(data:font/woff2;base64,${mono}) format('woff2'); font-weight: 100 800; }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: ${BG}; font-family: Inter, system-ui, sans-serif; position: relative; overflow: hidden; }
  .cloud { position: absolute; inset: 0; }
  .glow { position: absolute; left: 700px; top: 120px; width: 460px; height: 460px;
    background: radial-gradient(circle, rgba(125,211,252,0.55) 0%, rgba(56,189,248,0.28) 32%, rgba(56,189,248,0) 68%); }
  .core { position: absolute; left: 916px; top: 336px; width: 44px; height: 44px; border-radius: 50%;
    background: #fff; box-shadow: 0 0 40px rgba(255,255,255,0.85); }
  .copy { position: absolute; left: 84px; top: 168px; max-width: 640px; }
  .eyebrow { font-family: JetBrains, monospace; font-size: 22px; letter-spacing: 0.22em;
    color: ${CYAN_SOFT}; text-transform: uppercase; }
  h1 { font-size: 92px; line-height: 1.02; font-weight: 800; color: ${TEXT}; margin-top: 22px; letter-spacing: -0.02em; }
  .role { font-size: 38px; color: ${MUTED}; margin-top: 22px; font-weight: 500; }
  .rule { width: 132px; height: 4px; background: ${CYAN}; margin-top: 34px; border-radius: 2px; }
  .cta { position: absolute; left: 84px; bottom: 74px; font-family: JetBrains, monospace; font-size: 24px;
    color: ${CYAN_SOFT}; border: 2px solid rgba(56,189,248,0.5); border-radius: 999px; padding: 12px 26px; }
  .url { position: absolute; right: 60px; bottom: 40px; font-family: JetBrains, monospace; font-size: 20px; color: rgba(148,163,184,0.7); }
</style></head><body>
  <svg class="cloud" width="1200" height="630" aria-hidden="true">${dots.join('')}</svg>
  <div class="glow"></div>
  <div class="core"></div>
  <div class="copy">
    <div class="eyebrow">Portfolio · IA aplicada</div>
    <h1>${name}</h1>
    <div class="role">${role}</div>
    <div class="rule"></div>
  </div>
  <div class="cta">Hablar con Rafita</div>
  <div class="url">cv · rag · llm locales</div>
</body></html>`;

// ── Rasterizado con Chromium ───────────────────────────────────────────────
const browser = await chromium.launch();

async function raster(svg, size, outFile) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>*{margin:0}html,body{width:${size}px;height:${size}px;overflow:hidden;background:transparent}
     img{width:${size}px;height:${size}px;display:block}</style>
     <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`,
  );
  await page.screenshot({ path: outFile, omitBackground: true });
  await page.close();
  console.log(outFile.split('/').pop());
}

await raster(faviconSvg, 32, `${PUBLIC_DIR}/icon-32.png`);
await raster(faviconSvg, 180, `${PUBLIC_DIR}/icon-180.png`);
await raster(faviconSvg, 512, `${PUBLIC_DIR}/icon-512.png`);

const ogPage = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await ogPage.setContent(ogHtml, { waitUntil: 'load' });
await ogPage.evaluate(() => document.fonts.ready);
await ogPage.waitForTimeout(200);
await ogPage.screenshot({ path: `${PUBLIC_DIR}/og-image.png` });
await ogPage.close();
console.log('og-image.png (1200×630)');

await browser.close();
console.log(`iconos y OG image con "${name}" · "${role}" (facts.json)`);
