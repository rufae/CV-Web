import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Bloque 6: el progreso NO se suscribe en componentes de render.
 *
 * `useExperience((s) => s.progress)` re-renderiza React en CADA fotograma de
 * scroll (el store notifica con un número nuevo por evento). Desde la ronda 4
 * el progreso se lee con `getState()` dentro de `useFrame`, y el DOM (barra
 * de progreso) se escribe con una suscripción transitoria.
 */

const SRC = fileURLToPath(new URL('../', import.meta.url));

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === '__tests__') continue;
      out.push(...walk(path));
    } else if (entry.endsWith('.tsx')) {
      out.push(path);
    }
  }
  return out;
}

/** Texto de la llamada `useExperience(...)` con paréntesis balanceados. */
function callText(text: string, openIndex: number): string {
  let depth = 0;
  for (let i = openIndex; i < text.length && i < openIndex + 500; i++) {
    const ch = text[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex, i + 1);
    }
  }
  return text.slice(openIndex, openIndex + 500);
}

describe('sin selectores de progress en componentes de render', () => {
  it('ningún .tsx suscribe progress con un selector de zustand', () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, 'utf8');
      const pattern = /useExperience\s*\(/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) {
        const open = match.index + match[0].length - 1;
        const args = callText(text, open);
        // Se excluye `getState()` (lectura en frame) y `subscribe(...)` de la
        // barra de progreso (escritura imperativa por ref, sin re-render).
        if (/^\(\s*\)/.test(args) || /^\.subscribe/.test(args)) continue;
        if (/\.progress\b/.test(args)) {
          const line = text.slice(0, match.index).split('\n').length;
          offenders.push(`${file.replace(SRC, 'src/')}:${line} ${args.replace(/\s+/g, ' ').slice(0, 80)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('el progreso se lee con getState (los frames no pasan por React)', () => {
    const files: Array<[string, string]> = [
      ['fade', 'experience/fade.ts'],
      ['Query', 'experience/Query.tsx'],
      ['CameraRig', 'experience/CameraRig.tsx'],
      ['Converge', 'experience/Converge.tsx'],
    ];
    for (const [name, relative] of files) {
      const text = readFileSync(join(SRC, relative), 'utf8');
      expect(text, `${name} lee el progreso en el frame`).toContain(
        'useExperience.getState().progress',
      );
    }
  });
});
