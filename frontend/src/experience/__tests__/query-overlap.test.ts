import { describe, expect, it } from 'vitest';

import {
  QUERY_MAX_CORE_PX,
  QUERY_MAX_HALO_PX,
  clampPx,
  spriteScaleForPx,
} from '../query-overlap';

describe('query-overlap', () => {
  it('la escala del sprite crece con los px y decrece con el alto del viewport', () => {
    const a = spriteScaleForPx(12, 55, 1080);
    expect(spriteScaleForPx(24, 55, 1080)).toBeCloseTo(a * 2, 10);
    expect(spriteScaleForPx(12, 55, 2160)).toBeCloseTo(a / 2, 10);
    expect(spriteScaleForPx(12, 55, 0)).toBe(0);
  });

  it('14 px a 1080 de alto y fov 55 son una escala pequeña pero positiva', () => {
    const s = spriteScaleForPx(QUERY_MAX_CORE_PX, 55, 1080);
    expect(s).toBeGreaterThan(0.01);
    expect(s).toBeLessThan(0.02);
  });

  it('el clamp nunca deja pasar el máximo ni valores negativos', () => {
    expect(clampPx(QUERY_MAX_HALO_PX + 8, QUERY_MAX_HALO_PX)).toBe(QUERY_MAX_HALO_PX);
    expect(clampPx(-3, QUERY_MAX_HALO_PX)).toBe(0);
    expect(clampPx(30, QUERY_MAX_HALO_PX)).toBe(30);
  });

});
