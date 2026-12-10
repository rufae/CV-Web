/** Parámetros por tier de calidad de render. */

export interface QualityTier {
  points: number;
  dpr: number;
  post: boolean;
}

export const TIERS: Record<'high' | 'medium' | 'low' | 'none', QualityTier> = {
  high: { points: 25000, dpr: 2, post: true },
  medium: { points: 12000, dpr: 1.5, post: false },
  low: { points: 5000, dpr: 1, post: false },
  none: { points: 0, dpr: 1, post: false },
};

export type QualityLevel = 'high' | 'medium' | 'low' | 'none';

/** Siguiente tier hacia abajo cuando los FPS caen por debajo del mínimo (45).
 *  `null` si ya estamos en el suelo: no hay degradación infinita. */
export function nextTierDown(quality: QualityLevel): QualityLevel | null {
  switch (quality) {
    case 'high':
      return 'medium';
    case 'medium':
      return 'low';
    default:
      return null;
  }
}
