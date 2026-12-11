import { readFile, writeFile } from 'node:fs/promises';

import { loadEnv } from 'vite';

/**
 * Aplica el dominio definitivo (`SITE_URL`) al build: canonical, hreflang,
 * OG/Twitter, JSON-LD, robots.txt y sitemap.xml. Sin SITE_URL se mantiene el
 * placeholder `https://cv.tudominio.example` (nunca se publica un dominio falso).
 *
 * Se lee del entorno del build o de `.env.production` / `.env.local`:
 *   SITE_URL=https://midominio.tld npm run build
 */
const PLACEHOLDER = 'https://cv.tudominio.example';
const files = ['dist/index.html', 'dist/robots.txt', 'dist/sitemap.xml'];

const fromFiles = loadEnv('production', process.cwd(), '')['SITE_URL'] ?? '';
const siteUrl = (process.env['SITE_URL'] ?? fromFiles).trim().replace(/\/+$/, '');

if (siteUrl === '') {
  console.log(`SITE_URL sin definir: se mantiene el placeholder ${PLACEHOLDER}`);
  process.exit(0);
}

if (!/^https?:\/\//.test(siteUrl)) {
  throw new Error(`SITE_URL debe empezar por http(s):// (recibido: ${siteUrl})`);
}

let touched = 0;
for (const file of files) {
  const text = await readFile(file, 'utf8');
  if (text.includes(PLACEHOLDER)) {
    await writeFile(file, text.replaceAll(PLACEHOLDER, siteUrl));
    touched += 1;
  }
}

console.log(`SITE_URL=${siteUrl} aplicado a ${touched} archivo(s)`);
