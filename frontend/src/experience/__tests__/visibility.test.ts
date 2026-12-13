import { describe, expect, it } from 'vitest';

import {
  GROUP_WINDOWS,
  SCENE_GROUPS,
  visibleRange,
  windowFade,
  type GroupName,
} from '../visibility';

/** Barrido de progreso pedido por la regla del Bloque 1 (0 → 1, paso 0,005). */
const SWEEP: number[] = [];
for (let p = 0; p <= 1.0001; p += 0.005) SWEEP.push(Math.round(p * 1000) / 1000);

/** Intervalo de progreso en el que la escena `s` es la activa (round(u·5)). */
function sceneRange(scene: number): [number, number] {
  return [(scene - 0.5) / 5, (scene + 0.5) / 5];
}

describe('ventanas de visibilidad (exclusividad por escena)', () => {
  it('en todo el barrido solo hay UN grupo de escena visible', () => {
    const offenders: string[] = [];
    for (const p of SWEEP) {
      const visible = SCENE_GROUPS.filter((name) => windowFade(p, GROUP_WINDOWS[name]) > 0);
      if (visible.length > 1) offenders.push(`${p}: ${visible.join(' + ')}`);
    }
    expect(offenders).toEqual([]);
  });

  it('el grupo visible es siempre el de la escena activa (o ninguno en el relevo)', () => {
    const offenders: string[] = [];
    for (const p of SWEEP) {
      const active = Math.min(5, Math.round(p * 5));
      for (const name of SCENE_GROUPS) {
        const fade = windowFade(p, GROUP_WINDOWS[name]);
        const scene = GROUP_WINDOWS[name].scene as number;
        if (fade > 0 && scene !== active) offenders.push(`${p}: ${name} (escena ${scene}) con escena activa ${active}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('ninguna ventana visible invade el intervalo de otra escena', () => {
    for (const name of SCENE_GROUPS) {
      const scene = GROUP_WINDOWS[name].scene as number;
      const [from, to] = visibleRange(GROUP_WINDOWS[name]);
      const [min, max] = sceneRange(scene);
      // Recorte al rango real de progreso [0, 1].
      expect(Math.max(from, 0), `${name} entra tarde`).toBeGreaterThanOrEqual(min - 1e-9);
      expect(Math.min(to, 1), `${name} sale temprano`).toBeLessThanOrEqual(max + 1e-9);
    }
  });

  it('las ventanas visibles no se solapan más de un 15 % (y en el solape el saliente está ≤ 0,3)', () => {
    for (let i = 0; i < SCENE_GROUPS.length; i++) {
      for (let j = i + 1; j < SCENE_GROUPS.length; j++) {
        const a = SCENE_GROUPS[i] as GroupName;
        const b = SCENE_GROUPS[j] as GroupName;
        const ra = visibleRange(GROUP_WINDOWS[a]);
        const rb = visibleRange(GROUP_WINDOWS[b]);
        const overlap = Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]);
        const lenA = Math.min(ra[1], 1) - Math.max(ra[0], 0);
        const lenB = Math.min(rb[1], 1) - Math.max(rb[0], 0);
        expect(overlap / Math.max(lenA, 1e-6), `${a} ∩ ${b}`).toBeLessThanOrEqual(0.15);
        expect(overlap / Math.max(lenB, 1e-6), `${b} ∩ ${a}`).toBeLessThanOrEqual(0.15);
        // En el solape, el grupo saliente nunca supera 0,3 de opacidad.
        const from = Math.max(ra[0], rb[0], 0);
        const to = Math.min(ra[1], rb[1], 1);
        for (let p = from; p <= to + 1e-9; p += 0.005) {
          const fa = windowFade(p, GROUP_WINDOWS[a]);
          const fb = windowFade(p, GROUP_WINDOWS[b]);
          if (fa > 0 && fb > 0) expect(Math.max(fa, fb)).toBeLessThanOrEqual(0.3 + 1e-9);
        }
      }
    }
  });

  it('cada grupo está a opacidad 1 en el centro de SU escena y a 0 en los demás', () => {
    for (const name of SCENE_GROUPS) {
      const scene = GROUP_WINDOWS[name].scene as number;
      const center = scene / 5;
      expect(windowFade(center, GROUP_WINDOWS[name]), `${name} en su centro`).toBe(1);
      for (const other of SCENE_GROUPS) {
        if (other === name) continue;
        const otherCenter = (GROUP_WINDOWS[other].scene as number) / 5;
        expect(windowFade(otherCenter, GROUP_WINDOWS[name]), `${name} en la escena ${other}`).toBe(0);
      }
    }
  });

  it('la nube y la consulta son ambiente: presentes en todo el viaje', () => {
    for (const p of SWEEP) {
      expect(windowFade(p, GROUP_WINDOWS.cloud), `cloud @ ${p}`).toBe(1);
      expect(windowFade(p, GROUP_WINDOWS.query), `query @ ${p}`).toBe(1);
    }
  });

  it('el fade es determinista: barrer el progreso da el mismo estado que leerlo', () => {
    const a = SWEEP.map((p) => windowFade(p, GROUP_WINDOWS.trajectory));
    const b = SWEEP.map((p) => windowFade(p, GROUP_WINDOWS.trajectory));
    expect(a).toEqual(b);
    // Monótono en cada lado de la ventana (sin oscilaciones ni ciclos).
    for (let i = 1; i < SWEEP.length; i++) {
      const delta = (a[i] as number) - (a[i - 1] as number);
      const expected = (SWEEP[i] as number) <= 0.53 ? 1 : -1;
      if ((a[i] as number) === 0 && (a[i - 1] as number) === 0) continue;
      expect(Math.sign(delta) === 0 || Math.sign(delta) === expected).toBe(true);
    }
  });
});
