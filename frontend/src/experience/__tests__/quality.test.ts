import { describe, expect, it } from 'vitest';

import { TIERS, nextTierDown } from '../quality';

describe('degradación de calidad por FPS bajos', () => {
  it('baja un tier por paso: high → medium → low', () => {
    expect(nextTierDown('high')).toBe('medium');
    expect(nextTierDown('medium')).toBe('low');
  });

  it('en el suelo no degrada (sin bucle infinito)', () => {
    expect(nextTierDown('low')).toBeNull();
    expect(nextTierDown('none')).toBeNull();
  });

  it('cada paso baja también el DPR y los puntos', () => {
    expect(TIERS.high.dpr).toBeGreaterThan(TIERS.medium.dpr);
    expect(TIERS.medium.dpr).toBeGreaterThan(TIERS.low.dpr);
    expect(TIERS.high.points).toBeGreaterThan(TIERS.medium.points);
    expect(TIERS.medium.points).toBeGreaterThan(TIERS.low.points);
  });
});
