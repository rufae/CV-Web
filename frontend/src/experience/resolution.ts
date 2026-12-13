/**
 * Resolución dinámica (Bloque 2): el DPR baja o sube por escalera según el
 * p95 del fotograma, con histéresis para que NUNCA ciclarse.
 *
 *  · p95 > 25 ms durante 1,5 s  → baja un paso (2 → 1,5 → 1 → 0,75)
 *  · p95 < 14 ms durante 5 s    → sube un paso (techo = DPR del tier)
 *  · 3 s de margen tras cada cambio y 60 muestras mínimas
 *
 * La decisión es una función PURA (estado + entrada → acción) para poder
 * testearla sin navegador ni GPU; el hook solo acumula fotograma y aplica.
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

import { framePercentile, frameSampleCount, pushFrame, resetFrames } from './perf-stats';

/** Escalera de resolución efectiva (de menor a mayor). */
export const DPR_LADDER = [0.75, 1, 1.5, 2] as const;

export const SLOW_P95_MS = 25;
export const SLOW_MS = 1500;
export const FAST_P95_MS = 14;
export const FAST_MS = 5000;
export const COOLDOWN_MS = 3000;
export const MIN_SAMPLES = 60;

/** Siguiente paso hacia abajo; `null` si ya estamos en el suelo. */
export function stepDown(dpr: number): number | null {
  for (let i = DPR_LADDER.length - 1; i >= 0; i--) {
    const value = DPR_LADDER[i] as number;
    if (value < dpr - 1e-6) return value;
  }
  return null;
}

/** Siguiente paso hacia arriba sin superar `max`; `null` si ya está al tope. */
export function stepUp(dpr: number, max: number): number | null {
  for (const value of DPR_LADDER) {
    if (value > dpr + 1e-6 && value <= max + 1e-6) return value;
  }
  return null;
}

export interface AdaptiveState {
  /** Inicio de la racha lenta (ms), o null si no hay racha. */
  slowSince: number | null;
  /** Inicio de la racha rápida (ms), o null si no hay racha. */
  fastSince: number | null;
  /** Último cambio aplicado (ms), o null si nunca. */
  lastChange: number | null;
}

export type AdaptiveAction =
  | { type: 'down'; dpr: number }
  | { type: 'up'; dpr: number }
  | { type: 'none' };

export interface AdaptiveInput {
  now: number;
  p95: number;
  samples: number;
  current: number;
  max: number;
}

/**
 * Decisión de un paso de resolución. `state` se devuelve SIEMPRE (incluso
 * cuando no se actúa) para que el caller lo guarde: las rachas se acumulan
 * fuera del cooldown y se reinician al cambiar.
 */
export function adaptiveStep(
  state: AdaptiveState,
  input: AdaptiveInput,
): { state: AdaptiveState; action: AdaptiveAction } {
  const { now, p95, samples, current, max } = input;
  const next: AdaptiveState = { ...state };

  if (samples < MIN_SAMPLES) return { state: next, action: { type: 'none' } };
  if (state.lastChange !== null && now - state.lastChange < COOLDOWN_MS) {
    return { state: next, action: { type: 'none' } };
  }

  if (p95 > SLOW_P95_MS) {
    next.slowSince = state.slowSince ?? now;
    next.fastSince = null;
    if (now - next.slowSince >= SLOW_MS) {
      const target = stepDown(current);
      next.slowSince = null;
      if (target !== null) {
        next.lastChange = now;
        return { state: next, action: { type: 'down', dpr: target } };
      }
    }
  } else {
    next.slowSince = null;
  }

  if (p95 < FAST_P95_MS) {
    next.fastSince = state.fastSince ?? now;
    if (now - next.fastSince >= FAST_MS) {
      const target = stepUp(current, max);
      next.fastSince = null;
      if (target !== null) {
        next.lastChange = now;
        return { state: next, action: { type: 'up', dpr: target } };
      }
    }
  } else {
    next.fastSince = null;
  }

  return { state: next, action: { type: 'none' } };
}

/**
 * Recolecta fotogramas (compartidos con el HUD) y aplica la escalera de DPR.
 * `current`/`max` llegan por props para que el hook no se suscriba al store
 * (los cambios de DPR son discretos y los decide el padre).
 */
export function useAdaptiveResolution(
  current: number,
  max: number,
  onChange: (dpr: number) => void,
): void {
  const stateRef = useRef<AdaptiveState>({ slowSince: null, fastSince: null, lastChange: null });
  const currentRef = useRef(current);
  const maxRef = useRef(max);
  const changeRef = useRef(onChange);
  currentRef.current = current;
  maxRef.current = max;
  changeRef.current = onChange;

  useFrame((_, delta) => {
    pushFrame(delta * 1000);
    const samples = frameSampleCount();
    if (samples < MIN_SAMPLES) return;
    const { state, action } = adaptiveStep(stateRef.current, {
      now: performance.now(),
      p95: framePercentile(0.95),
      samples,
      current: currentRef.current,
      max: maxRef.current,
    });
    stateRef.current = state;
    if (action.type === 'none') return;
    // Ventana nueva: tras el cambio no se mezclan fotogramas de DPRs distintos.
    resetFrames();
    changeRef.current(action.dpr);
  });
}
