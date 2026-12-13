import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { EN } from '@/content/en';
import { ES } from '@/content/es';
import { FACTS } from '@/content/facts';

/**
 * Higiene del contenido: lo que el CV exige que NUNCA aparezca ni en el
 * diccionario ni en los archivos que se sirven.
 *
 * 1. Sin corchetes de plantilla visibles (`[IIA]`) ni `TODO` en ES/EN.
 * 2. Sin teléfono en ningún archivo servido.
 * 3. Paridad total ES/EN (claves Y longitud de cada array).
 * 4. Las cifras de evaluación llegan por placeholder (`{{…}}`), nunca como
 *    literal; los demás números de proyecto son idénticos en ES y EN.
 */

/** Hojas de un diccionario: todas sus cadenas con la ruta de la clave. */
function leaves(value: unknown, path = ''): Array<{ path: string; text: string }> {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, i) => leaves(item, `${path}[${i}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      leaves(child, path === '' ? key : `${path}.${key}`),
    );
  }
  return [];
}

const STRINGS = [
  ...leaves(ES).map((leaf) => ({ lang: 'ES' as const, ...leaf })),
  ...leaves(EN).map((leaf) => ({ lang: 'EN' as const, ...leaf })),
];

/** Claves que el informe de evaluación sabe rellenar en los `{{…}}`. */
const REPORT_KEYS = new Set([
  'recall_at_k',
  'mrr',
  'hit_rate',
  'refusal_recall',
  'refusal_precision',
  'leaks',
  'answerable',
  'refusal_cases',
  'injection_cases',
  'injection_refused',
  'cases',
  'capstone',
]);

/** Archivos de texto que acaban servidos (los binarios se ignoran). */
const TEXT_EXT = /\.(ts|tsx|html|json|webmanifest|svg|xml|txt|md|css|js|mjs)$/;

function textFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return textFiles(path);
    return TEXT_EXT.test(name) && !/\.test\.|\.spec\./.test(name) ? [path] : [];
  });
}

describe('contenido: sin placeholders ni datos personales', () => {
  it('(a) ninguna cadena de ES/EN contiene "[" ni "TODO"', () => {
    const offenders = STRINGS.filter(({ text }) => text.includes('[') || /\bTODO\b/.test(text)).map(
      ({ lang, path, text }) => `${lang} ${path}: ${text}`,
    );
    expect(offenders).toEqual([]);
  });

  it('(b) ningún archivo servido contiene un teléfono', () => {
    const roots = [resolve('src'), resolve('public'), resolve('index.html')];
    const files = roots.flatMap((root) =>
      statSync(root).isDirectory() ? textFiles(root) : [root],
    );
    expect(files.length).toBeGreaterThan(30);
    const spanish = /\b(?:6\d{8}|7\d{8})\b/;
    const international = /\+\d{2}[ -]?\d{9}\b/;
    const offenders = files.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return spanish.test(text) || international.test(text);
    });
    expect(offenders).toEqual([]);
  });
});

describe('contenido: paridad ES/EN', () => {
  it('(c) mismas claves y misma longitud en todos los arrays', () => {
    const walk = (value: unknown, path: string, out: Map<string, string>) => {
      if (Array.isArray(value)) {
        out.set(path, String(value.length));
        value.forEach((item, i) => walk(item, `${path}[${i}]`, out));
        return;
      }
      if (value !== null && typeof value === 'object') {
        for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
          walk(child, path === '' ? key : `${path}.${key}`, out);
        }
      }
    };
    const es = new Map<string, string>();
    const en = new Map<string, string>();
    walk(ES, '', es);
    walk(EN, '', en);
    expect([...en.keys()].sort()).toEqual([...es.keys()].sort());
    const divergent = [...es.entries()]
      .filter(([path, length]) => en.get(path) !== length)
      .map(([path, length]) => `${path}: ES=${length} EN=${en.get(path)}`);
    expect(divergent).toEqual([]);
  });
});

describe('contenido: las cifras salen del informe, no de un literal', () => {
  it('(d) todo "{{…}}" del contenido es una clave que el informe sabe rellenar', () => {
    const unknown = new Set<string>();
    for (const { text } of STRINGS) {
      for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) {
        if (!REPORT_KEYS.has(match[1])) unknown.add(match[1]);
      }
    }
    expect([...unknown]).toEqual([]);
  });

  it('(d) el contenido usa los placeholders del informe para sus métricas', () => {
    const all = STRINGS.map(({ text }) => text).join('\n');
    expect(all).toContain('{{cases}}');
    expect(all).toContain('{{recall_at_k}}');
    expect(all).toContain('{{refusal_recall}}');
    expect(all).toContain('{{leaks}}');
  });

  it('(d) ningún resultado de proyecto publica una métrica como literal', () => {
    const report = JSON.parse(
      readFileSync(resolve('public/eval-latest.json'), 'utf8'),
    ) as { metrics?: Record<string, number>; cases?: number };
    // Cada cifra del informe, con punto y con coma decimal.
    const published = new Set<string>();
    for (const value of Object.values(report.metrics ?? {})) {
      published.add(String(value));
      published.add(String(value).replace('.', ','));
    }
    if (report.cases !== undefined) published.add(String(report.cases));

    const literals = ES.projects.items
      .flatMap((item) => item.results)
      .map((result) => result.value)
      .filter((value) => !value.startsWith('{{'));
    // Ni igual a una cifra del informe…
    expect(literals.filter((value) => published.has(value))).toEqual([]);
    // …ni un porcentaje de métrica escrito a mano (0,967 / 0.967).
    expect(literals.filter((value) => /\b0[.,]\d{1,3}\b/.test(value))).toEqual([]);
  });

  it('(d) ES y EN publican las mismas cifras en los proyectos', () => {
    // Normaliza el separador decimal local: ES "2.020" = EN "2,020".
    const digits = (value: string) =>
      value.startsWith('{{') ? value : value.replace(/\D/g, '');
    const shape = (d: typeof ES) =>
      d.projects.items.map((item) => [item.id, item.results.map((r) => digits(r.value)).join('|')]);
    expect(shape(EN)).toEqual(shape(ES));
  });

  it('(d) facts.json no arrastra restos de la v1 ni porcentajes inventados', () => {
    const serialized = JSON.stringify(FACTS);
    expect(serialized).not.toContain('"level"');
    expect(serialized).not.toContain('"projects"');
    expect(serialized).not.toContain('"certifications"');
    expect(serialized).not.toContain('"languages"');
    expect(serialized).not.toContain('"profile"');
  });
});
