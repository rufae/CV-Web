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
