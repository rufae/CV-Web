import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Guardia de dominio (Bloque 5): el build NO puede publicar el dominio
 * provisional. Cubre las tres rutas del script `apply-site-url.mjs`.
 */

const SCRIPT = fileURLToPath(new URL('../../scripts/apply-site-url.mjs', import.meta.url));
const PLACEHOLDER = 'https://cv.tudominio.example';

function makeDist(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cvweb-siteurl-'));
  mkdirSync(join(dir, 'dist', 'en'), { recursive: true });
  const html = `<!doctype html><html lang="es"><head>
    <link rel="canonical" href="${PLACEHOLDER}/" />
    <meta property="og:url" content="${PLACEHOLDER}/" />
    <script type="application/ld+json">{"url": "${PLACEHOLDER}/"}</script>
  </head><body></body></html>`;
  writeFileSync(join(dir, 'dist', 'index.html'), html);
  writeFileSync(join(dir, 'dist', 'en', 'index.html'), html);
  writeFileSync(join(dir, 'dist', 'robots.txt'), `Sitemap: ${PLACEHOLDER}/sitemap.xml\n`);
  writeFileSync(join(dir, 'dist', 'sitemap.xml'), `<url><loc>${PLACEHOLDER}/</loc></url>`);
  return dir;
}

function run(dir: string, env: Record<string, string | undefined>) {
  return spawnSync('node', [SCRIPT], {
    cwd: dir,
    encoding: 'utf8',
    // Se limpian las tres marcas: sin esto, el env de CI (que sí define
    // ALLOW_PROVISIONAL_SITE_URL) se heredaría y el guardia nunca fallaría.
    env: {
      ...process.env,
      CI: undefined,
      SITE_URL: undefined,
      ALLOW_PROVISIONAL_SITE_URL: undefined,
      ...env,
    },
  });
}

describe('apply-site-url (guardia de dominio)', () => {
  it('en CI y sin SITE_URL el build FALLA (nada de dominio provisional publicado)', () => {
    const dir = makeDist();
    const result = run(dir, { CI: 'true', SITE_URL: '' });
    expect(result.status).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain('SITE_URL sin definir');
  });

  it('los jobs de test pueden marcar ALLOW_PROVISIONAL_SITE_URL=1', () => {
    const dir = makeDist();
    const result = run(dir, { CI: 'true', SITE_URL: '', ALLOW_PROVISIONAL_SITE_URL: '1' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('ALLOW_PROVISIONAL_SITE_URL=1');
  });

  it('en desarrollo local sin SITE_URL solo avisa', () => {
    const dir = makeDist();
    const result = run(dir, { CI: '', SITE_URL: '' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('se mantiene el placeholder');
  });

  it('con SITE_URL sustituye el placeholder en home, /en, robots y sitemap', () => {
    const dir = makeDist();
    const result = run(dir, { SITE_URL: 'https://rafael.example' });
    expect(result.status).toBe(0);
    for (const file of ['dist/index.html', 'dist/en/index.html', 'dist/robots.txt', 'dist/sitemap.xml']) {
      const text = readFileSync(join(dir, file), 'utf8');
      expect(text, file).not.toContain(PLACEHOLDER);
      expect(text, file).toContain('https://rafael.example');
    }
    expect(readFileSync(join(dir, 'dist', 'index.html'), 'utf8')).toContain(
      'https://rafael.example/',
    );
  });

});
