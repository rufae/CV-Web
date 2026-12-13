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
const files = ['dist/index.html', 'dist/en/index.html', 'dist/robots.txt', 'dist/sitemap.xml'];

const fromFiles = loadEnv('production', process.cwd(), '')['SITE_URL'] ?? '';
const siteUrl = (process.env['SITE_URL'] ?? fromFiles).trim().replace(/\/+$/, '');

if (siteUrl === '') {
  const inCi = process.env['CI'] === 'true' || process.env['CI'] === '1';
  const allowed = process.env['ALLOW_PROVISIONAL_SITE_URL'] === '1';
  if (inCi && !allowed) {
    console.error(
      `ERROR: SITE_URL sin definir y el build corre en CI. ` +
        `No se puede publicar ${PLACEHOLDER}. ` +
        `Define SITE_URL (o ALLOW_PROVISIONAL_SITE_URL=1 en los jobs de test).`,
    );
    process.exit(1);
  }
  console.log(
    `SITE_URL sin definir: se mantiene el placeholder ${PLACEHOLDER}` +
      (inCi ? ' (ALLOW_PROVISIONAL_SITE_URL=1)' : ''),
  );
  process.exit(0);
}

if (!/^https?:\/\//.test(siteUrl)) {
  throw new Error(`SITE_URL debe empezar por http(s):// (recibido: ${siteUrl})`);
}

let touched = 0;
let missing = [];
for (const file of files) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    // La ruta /en puede no existir en builds antiguos: se avisa, no se rompe.
    missing.push(file);
    continue;
  }
  if (text.includes(PLACEHOLDER)) {
    await writeFile(file, text.replaceAll(PLACEHOLDER, siteUrl));
    touched += 1;
  } else if (text.includes(siteUrl)) {
    touched += 1;
  }
}

if (missing.length > 0) {
  console.log(`archivos ausentes (se omiten): ${missing.join(', ')}`);
}
console.log(`SITE_URL=${siteUrl} aplicado a ${touched} archivo(s)`);

// Red final: si el placeholder sigue en cualquier archivo de publicación, el
// build FALLA (nunca se sirve un dominio falso).
for (const file of files) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    continue;
  }
  if (text.includes(PLACEHOLDER)) {
    console.error(`ERROR: ${PLACEHOLDER} sigue en ${file} tras aplicar SITE_URL=${siteUrl}`);
    process.exit(1);
  }
}
