import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Las métricas publicadas salen de `eval/reports/latest.json`, `facts.json` o
 * `/api/status` — NUNCA de un literal en el código. Este test falla si alguien
 * vuelve a escribir una cifra de métrica a mano (pasó con recall "0,983" en el
 * contenido y con un fallback que inventaba "1,000").
 *
 * Se buscan cifras de métrica EN CONTEXTO de métrica (asignaciones de campos
 * del informe y textos que mezclan nombre de métrica con su valor). Las
 * constantes numéricas de código (p. ej. `0.001` de un shader) no cuentan.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [
    /\b(recall_at_k|refusal_recall|leaks|p50_ms|p95_ms)\s*[:=]\s*-?\d/,
    'campo de métrica asignado a un literal',
  ],
  [
    /['"][^'"\n]*\b0[.,]\d{3}[^'"\n]*['"]/,
    'decimal de 3 cifras en un string (¿0,983 hardcodeado?)',
  ],
  [/['"][^'"\n]*\b1[.,]000[^'"\n]*['"]/, 'valor 1,000 en un string (¿rechazo hardcodeado?)'],
  [
    /['"][^'"\n]*\b(reclaim|recall|rechazo|fugas|refusal|leaks|latencia|p50|p95)[^'"\n]*\b\d+[.,]\d+[^'"\n]*['"]/i,
    'nombre de métrica y valor en el mismo string',
  ],
  // Fechas: la trayectoria se sirve desde facts.json, no de literales.
  [/\b20\d{2}-\d{2}-\d{2}\b/, 'fecha ISO escrita a mano'],
  [/\b20\d{2}\s*[/-]\s*20\d{2}\b/, 'rango de años escrito a mano'],
  [
    /\b(?:sept|ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-záéíóú]*\s+20\d{2}\b/i,
    'mes + año escrito a mano (la fuente es facts.json)',
  ],
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === '__tests__' ? [] : sourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(name) && !/\.(test|spec)\./.test(name) ? [path] : [];
  });
}

describe('integridad de métricas: ningún número publicado a mano', () => {
  const files = sourceFiles(resolve('src'));

  it('recorre código suficiente (el test no está vacío)', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it('no hay cifras de métricas escritas a mano en componentes ni contenido', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const [pattern, why] of PATTERNS) {
        const match = pattern.exec(text);
        if (match !== null) {
          const line = text.slice(0, match.index).split('\n').length;
          offenders.push(`${file.replace(resolve('src'), 'src')}:${line} → ${match[0]} (${why})`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('las métricas del informe se leen con los formateadores (sin cifras sueltas)', () => {
    const report = readFileSync(resolve('src/shared/lib/eval-report.ts'), 'utf8');
    // El fallback del informe no debe inventar valores: si aparece un objeto de
    // métricas con números, alguien volvió a escribirlos a mano.
    expect(/FALLBACK[^=]*=\s*\{[^}]*\d/.test(report)).toBe(false);
  });
});
