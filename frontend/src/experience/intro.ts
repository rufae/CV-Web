/**
 * Intro de carga de la experiencia (≤ 2,5 s, UNA vez por sesión).
 *
 * La nube pasa de ruido a clústeres (el "espacio de embeddings" se ordena)
 * mientras la consulta nace junto al CTA. Se salta con cualquier scroll,
 * rueda, toque, clic o tecla, y no se reproduce con reduced-motion ni en la
 * versión simple (esos modos ya sirven un póster estático).
 *
 * Presupuesto de movimiento: la intro anima exactamente 2 elementos (la
 * nube y la consulta); el reveal del héroe (CSS) está limitado a 3 grupos.
 *
 * No retrasa el LCP: el H1 es DOM y se pinta antes; el canvas se carga
 * después del primer idle y es quien arranca la intro.
 */
const KEY = 'cvweb.intro';
const DURATION_MS = 2200;

let startedAt = 0;
let active = false;
let skipped = false;
let cleanup: (() => void) | null = null;

function finish(): void {
  active = false;
  document.documentElement.dataset.intro = 'done';
  document.documentElement.dataset.introMs = String(Math.round(performance.now() - startedAt));
}

/** Arranca la intro si toca (3D, sin reduced-motion, primera vez de la sesión). */
export function startIntro(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Si el usuario ya se movió por la página, la apertura ya pasó.
  if (window.scrollY > 10) return;
  try {
    if (window.sessionStorage.getItem(KEY) === '1') return;
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    // Sin almacenamiento (modo privado): se reproduce igual, sin recordar.
  }
  active = true;
  skipped = false;
  startedAt = performance.now();
  // Diagnóstico para tests y capturas (no visible).
  document.documentElement.dataset.intro = 'running';

  const skip = () => {
    skipped = true;
    // Diagnóstico inmediato: el corte es instantáneo aunque el canvas aún
    // no haya montado (entonces `introProgress` no corre y 'done' tardaría).
    document.documentElement.dataset.intro = 'skipped';
    cleanup?.();
  };
  const opts: AddEventListenerOptions = { passive: true };
  window.addEventListener('wheel', skip, opts);
  window.addEventListener('touchmove', skip, opts);
  window.addEventListener('keydown', skip, opts);
  window.addEventListener('pointerdown', skip, opts);
  cleanup = () => {
    window.removeEventListener('wheel', skip);
    window.removeEventListener('touchmove', skip);
    window.removeEventListener('keydown', skip);
    window.removeEventListener('pointerdown', skip);
    cleanup = null;
  };
}

/**
 * Progreso 0..1 de la intro (ease-out), 1 si ya terminó, se saltó o no
 * aplica. Lo leen la nube y la consulta en su propio frame.
 */
export function introProgress(now: number): number {
  if (!active) return 1;
  if (skipped) {
    finish();
    return 1;
  }
  const t = Math.min(1, (now - startedAt) / DURATION_MS);
  if (t >= 1) {
    finish();
    return 1;
  }
  return 1 - (1 - t) ** 3;
}
