import { describe, expect, it } from 'vitest';

import { progressFromCenters } from '../scene-progress';

// Seis secciones iguales (900 px): centros cada 900 px.
const CENTERS = [450, 1350, 2250, 3150, 4050, 4950];

describe('progressFromCenters — la escena activa es la sección centrada', () => {
  it('en el centro de cada sección, scene === índice esperado', () => {
    CENTERS.forEach((center, index) => {
      const { scene, u } = progressFromCenters(center, CENTERS);
      expect(scene).toBe(index);
      expect(u).toBeCloseTo(index / (CENTERS.length - 1), 5);
    });
  });

  it('entre dos centros, la escena es la más cercana', () => {
    // 60 px antes del centro de la sección 2: sigue en la 2 (f=0,93 → ronda a 2).
    expect(progressFromCenters(2190, CENTERS).scene).toBe(2);
    // A mitad exacta entre centro 2 y 3 (2700): u=0,5 → scene=2.5 → redondea a 3.
    expect(progressFromCenters(2700, CENTERS).scene).toBe(3);
  });

  it('clamp: antes de la primera sección → 0; tras la última → última', () => {
    expect(progressFromCenters(-500, CENTERS)).toEqual({ u: 0, scene: 0 });
    const last = progressFromCenters(99999, CENTERS);
    expect(last.scene).toBe(5);
    expect(last.u).toBe(1);
  });

  it('secciones de alturas distintas: el centro sigue mandando', () => {
    const uneven = [450, 1400, 2500, 3300, 4200, 5100];
    uneven.forEach((center, index) => {
      expect(progressFromCenters(center, uneven).scene).toBe(index);
    });
  });

  it('sin secciones suficientes → escena 0', () => {
    expect(progressFromCenters(100, [50])).toEqual({ u: 0, scene: 0 });
  });
});
