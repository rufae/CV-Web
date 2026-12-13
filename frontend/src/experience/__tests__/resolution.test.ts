import { describe, expect, it } from 'vitest';

import { framePercentile, frameSampleCount, percentile, pushFrame, resetFrames } from '../perf-stats';
import {
  COOLDOWN_MS,
  FAST_MS,
  MIN_SAMPLES,
  SLOW_MS,
  adaptiveStep,
  stepDown,
  stepUp,
  type AdaptiveState,
} from '../resolution';

const IDLE: AdaptiveState = { slowSince: null, fastSince: null, lastChange: null };

function run(state: AdaptiveState, over: Partial<{ now: number; p95: number; samples: number; current: number; max: number }>) {
  return adaptiveStep(state, {
    now: 0,
    p95: 16,
    samples: 120,
    current: 2,
    max: 2,
    ...over,
  });
}

describe('escalera de DPR', () => {
  it('baja y sube un paso sin salir de la escalera', () => {
    expect(stepDown(2)).toBe(1.5);
    expect(stepDown(1.5)).toBe(1);
    expect(stepDown(1)).toBe(0.75);
    expect(stepDown(0.75)).toBeNull();
    expect(stepUp(0.75, 2)).toBe(1);
    expect(stepUp(1, 2)).toBe(1.5);
    expect(stepUp(1.5, 2)).toBe(2);
    expect(stepUp(2, 2)).toBeNull();
  });

  it('nunca sube por encima del techo del tier', () => {
    expect(stepUp(1, 1.5)).toBe(1.5);
    expect(stepUp(1.5, 1.5)).toBeNull();
    expect(stepUp(0.75, 1)).toBe(1);
  });
});

describe('decisión de resolución (histéresis)', () => {
  it('sin muestras suficientes no decide', () => {
    const { action } = run(IDLE, { samples: MIN_SAMPLES - 1, p95: 60 });
    expect(action.type).toBe('none');
  });

  it('baja un paso tras 1,5 s con p95 > 25 ms', () => {
    let state = IDLE;
    const first = run(state, { now: 1000, p95: 30 });
    state = first.state;
    expect(first.action.type).toBe('none'); // empieza la racha
    const second = run(state, { now: 1000 + SLOW_MS - 1, p95: 30 });
    state = second.state;
    expect(second.action.type).toBe('none'); // aún no cumple
    const third = run(state, { now: 1000 + SLOW_MS, p95: 30 });
    expect(third.action).toEqual({ type: 'down', dpr: 1.5 });
  });

  it('una racha cortada reinicia el reloj (no acumula tiempo suelto)', () => {
    let state = run(IDLE, { now: 0, p95: 30 }).state;
    state = run(state, { now: 1000, p95: 16 }).state; // se corta
    expect(state.slowSince).toBeNull();
    const again = run(state, { now: 1200, p95: 30 });
    expect(again.action.type).toBe('none'); // vuelve a empezar
    expect(again.state.slowSince).toBe(1200);
  });

  it('sube un paso tras 5 s con p95 < 14 ms y respeta el techo', () => {
    let state: AdaptiveState = { slowSince: null, fastSince: null, lastChange: 0 };
    const early = run(state, { now: COOLDOWN_MS + 1000, p95: 8, current: 1.5 });
    state = early.state;
    expect(early.action.type).toBe('none');
    const late = run(state, { now: COOLDOWN_MS + 1000 + FAST_MS, p95: 8, current: 1.5, max: 2 });
    expect(late.action).toEqual({ type: 'up', dpr: 2 });
  });

  it('no sube si ya está en el techo del tier', () => {
    const state: AdaptiveState = { slowSince: null, fastSince: 1000, lastChange: 0 };
    const { action, state: next } = run(state, { now: 1000 + FAST_MS, p95: 8, current: 2, max: 2 });
    expect(action.type).toBe('none');
    expect(next.fastSince).toBeNull();
  });

  it('no cicla: el cooldown de 3 s bloquea cualquier cambio inmediato', () => {
    const state: AdaptiveState = { slowSince: null, fastSince: null, lastChange: 1000 };
    const { action } = run(state, { now: 1000 + COOLDOWN_MS - 1, p95: 60, samples: 500 });
    expect(action.type).toBe('none');
  });

  it('en el suelo (0,75) la racha lenta se consume sin acción', () => {
    const state: AdaptiveState = { slowSince: 0, fastSince: null, lastChange: null };
    const { action, state: next } = run(state, { now: SLOW_MS, p95: 40, current: 0.75 });
    expect(action.type).toBe('none');
    expect(next.slowSince).toBeNull();
  });
});

describe('muestreo de fotogramas', () => {
  it('el percentil ordena y acota el índice', () => {
    expect(percentile([], 0.5)).toBe(0);
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(3);
    expect(percentile([1, 2, 3, 4], 0.95)).toBe(4);
    expect(percentile([5], 0.95)).toBe(5);
  });

  it('descarta fotogramas absurdos (parón, pestaña oculta)', () => {
    resetFrames();
    pushFrame(16);
    pushFrame(5000);
    pushFrame(Number.NaN);
    pushFrame(-3);
    expect(frameSampleCount()).toBe(1);
    expect(framePercentile(0.5)).toBe(16);
    resetFrames();
    expect(frameSampleCount()).toBe(0);
  });
});
