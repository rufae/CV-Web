/**
 * Anillo de tiempos de fotograma (ms) compartido por la resolución dinámica
 * y el HUD `?perf=1` (Bloque 2).
 *
 * Un único colector en el bucle de render: quien quiera leer p50/p95 no
 * vuelve a medir. Los valores se descartan si son absurdos (pestaña oculta,
 * parón del sistema) para no contaminar los percentiles.
 */

/** Muestra ~4 s a 60 fps. */
const MAX_SAMPLES = 240;
/** Por encima de esto el frame no es render (parón, cambio de pestaña). */
const MAX_PLAUSIBLE_MS = 1000;

const samples: number[] = [];

/** Percentil sobre una lista ya ordenada (p en 0..1). */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[index] as number;
}

export function pushFrame(ms: number): void {
  if (!Number.isFinite(ms) || ms <= 0 || ms > MAX_PLAUSIBLE_MS) return;
  samples.push(ms);
  if (samples.length > MAX_SAMPLES) samples.shift();
}

/** Percentil p (0..1) de los últimos fotogramas, sin tocar el buffer. */
export function framePercentile(p: number): number {
  return percentile([...samples].sort((a, b) => a - b), p);
}

export function frameSampleCount(): number {
  return samples.length;
}

export function resetFrames(): void {
  samples.length = 0;
}
