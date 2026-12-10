import { describe, expect, it } from 'vitest';

import { EN } from '@/content/en';
import { ES } from '@/content/es';

/** Devuelve todas las rutas de claves de un diccionario (hojas y nodos). */
function keyPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  if (Array.isArray(value)) return value.flatMap((item, i) => keyPaths(item, `${prefix}[${i}]`));
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keyPaths(child, prefix === '' ? key : `${prefix}.${key}`),
  );
}

describe('i18n: ES y EN completos y sin cadenas mezcladas', () => {
  it('ambos diccionarios tienen exactamente las mismas claves', () => {
    const es = keyPaths(ES).sort();
    const en = keyPaths(EN).sort();
    expect(en).toEqual(es);
  });

  it('EN y ES no son el mismo texto (nadie se dejó la traducción copiada)', () => {
    expect(JSON.stringify(EN)).not.toBe(JSON.stringify(ES));
  });
});
