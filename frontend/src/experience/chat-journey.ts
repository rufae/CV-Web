/**
 * Recorrido de LA CONSULTA por el pipeline mientras el chat responde
 * (Bloque 3 · ronda 4).
 *
 * Módulo SIN dependencias (ni three ni React), igual que `query-pulse`: lo
 * escribe el chat (bundle inicial) y lo lee el chunk 3D. Importar three aquí
 * volvería a meter three.js en el JS inicial (medido en la ronda 3:
 * 107 → 213 kB gzip).
 *
 * Historia que cuenta, en el orden en que llegan los eventos SSE reales
 * (sin tocar el backend):
 *   enviar      → la consulta sale hacia RECUPERACIÓN
 *   `sources`   → fuentes recibidas: GUARDARRAÍLES
 *   `meta`      → proveedor conocido (gpu/cpu): ROUTER → se bifurca
 *   1er `token` → RESPUESTA
 *   `refusal`   → se corta en GUARDARRAÍLES con color de peligro
 *   `done`      → termina y vuelve al scroll (se apaga solo)
 *
 * `meta` llega normalmente ANTES que `sources`, así que el router solo se
 * alcanza cuando hay fuentes Y proveedor (con 600 ms de "evaluación" en
 * guardarraíles): si no, el paso del router nunca se vería.
 */

export type JourneyStage =
  | 'idle'
  | 'retrieval'
  | 'guards'
  | 'router'
  | 'response'
  | 'refused'
  | 'error'
  | 'done';

export interface JourneyState {
  stage: JourneyStage;
  /** Proveedor conocido (gpu/cpu) para la bifurcación del router. */
  provider: 'gpu' | 'cpu' | null;
  /** Hay fuentes del turno actual (la nube las ilumina). */
  sourcesSeen: boolean;
  /** Índice (0..3) de la etapa más alta alcanzada en este turno. */
  reached: number;
}

const ORDER: JourneyStage[] = ['idle', 'retrieval', 'guards', 'router', 'response'];

declare global {
  interface Window {
    /** Log de etapas del turno actual (diagnóstico para los tests e2e). */
    __journeyLog?: string[];
  }
}

/** Cada cambio de etapa se registra: los tests leen el log completo (un
 *  muestreo por fotograma se perdería etapas de milisegundos). */
function logStage(stage: JourneyStage): void {
  if (typeof window === 'undefined') return;
  const log = (window.__journeyLog ??= []);
  log.push(stage);
}

/** Retardo de la evaluación de guardarraíles antes de enrutar (ms). */
export const GUARDS_DWELL_MS = 600;
/** La respuesta terminada deja el recorrido visible un instante (ms). */
export const DONE_LINGER_MS = 2500;
/** El rechazo deja el nodo de peligro visible (ms). */
export const REFUSED_LINGER_MS = 6000;

const state: JourneyState = { stage: 'idle', provider: null, sourcesSeen: false, reached: 0 };
const listeners = new Set<() => void>();
let guardsTimer = 0;
let idleTimer = 0;

function clearTimer(id: number): void {
  if (id !== 0) window.clearTimeout(id);
}

function emit(): void {
  for (const listener of listeners) listener();
}

function setStage(stage: JourneyStage, patch: Partial<JourneyState> = {}): void {
  if (state.stage === stage && Object.keys(patch).length === 0) return;
  Object.assign(state, patch, { stage });
  logStage(stage);
  // `reached` se cuenta en PASOS (0..3): idle no es un paso.
  const step = Math.max(0, ORDER.indexOf(stage) - 1);
  if (step > state.reached) state.reached = step;
  emit();
}

/** Avanza (nunca retrocede) hasta `stage` si va después en el orden. */
function advanceTo(stage: JourneyStage, patch: Partial<JourneyState> = {}): void {
  if (ORDER.indexOf(stage) <= ORDER.indexOf(state.stage)) {
    if (Object.keys(patch).length > 0) {
      Object.assign(state, patch);
      emit();
    }
    return;
  }
  setStage(stage, patch);
}

export function getJourney(): JourneyState {
  return state;
}

/** Suscripción para el mini-trazador DOM (`useSyncExternalStore`). */
export function subscribeJourney(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** El usuario envía una pregunta: la consulta sale hacia recuperación. */
export function journeySend(): void {
  clearTimer(guardsTimer);
  clearTimer(idleTimer);
  guardsTimer = 0;
  idleTimer = 0;
  if (typeof window !== 'undefined') window.__journeyLog = [];
  setStage('retrieval', { provider: null, sourcesSeen: false, reached: 0 });
}

/** Evento `meta`: se conoce el proveedor que atenderá. */
export function journeyMeta(provider: 'gpu' | 'cpu'): void {
  setStage(state.stage === 'idle' ? 'retrieval' : state.stage, { provider });
  scheduleRouter();
}

/** Evento `sources`: fuentes recibidas → guardarraíles. */
export function journeySources(): void {
  advanceTo('guards', { sourcesSeen: true });
  scheduleRouter();
}

/** El router solo se alcanza con fuentes Y proveedor (con su dwell). */
function scheduleRouter(): void {
  if (state.stage !== 'guards' || state.provider === null || guardsTimer !== 0) return;
  guardsTimer = window.setTimeout(() => {
    guardsTimer = 0;
    if (state.stage === 'guards' && state.provider !== null) setStage('router');
  }, GUARDS_DWELL_MS);
}

/** Primer token del modelo: respuesta. */
export function journeyToken(): void {
  clearTimer(guardsTimer);
  guardsTimer = 0;
  advanceTo('response');
}

/** Rechazo (fuera de dominio / inyección): el recorrido se corta. */
export function journeyRefused(): void {
  clearTimer(guardsTimer);
  guardsTimer = 0;
  // El corte ocurre SIEMPRE en guardarraíles (paso 1), aunque aún no
  // hubieran llegado las fuentes.
  state.reached = Math.max(state.reached, 1);
  setStage('refused');
  scheduleIdle(REFUSED_LINGER_MS);
}

/** Error de red o del servidor: se corta y vuelve a la calma. */
export function journeyError(): void {
  clearTimer(guardsTimer);
  guardsTimer = 0;
  setStage('error');
  scheduleIdle(DONE_LINGER_MS);
}

/** Respuesta completa: termina y la consulta regresa a su sitio del scroll. */
export function journeyDone(): void {
  clearTimer(guardsTimer);
  guardsTimer = 0;
  // El backend envía `done` también tras un `refusal`: el corte en
  // guardarraíles manda (misma regla que el reducer del chat).
  if (state.stage === 'refused') {
    scheduleIdle(REFUSED_LINGER_MS);
    return;
  }
  setStage('done');
  scheduleIdle(DONE_LINGER_MS);
}

/** Vuelta a la calma (fin del recorrido, abort o reinicio de conversación). */
export function journeyReset(): void {
  clearTimer(guardsTimer);
  clearTimer(idleTimer);
  guardsTimer = 0;
  idleTimer = 0;
  setStage('idle', { provider: null, sourcesSeen: false, reached: 0 });
}

function scheduleIdle(delay: number): void {
  clearTimer(idleTimer);
  idleTimer = window.setTimeout(() => {
    idleTimer = 0;
    setStage('idle', { provider: null, sourcesSeen: false, reached: 0 });
  }, delay);
}

/** ¿La consulta está viajando por el pipeline (posición mandada por el chat)? */
export function isTravelling(stage: JourneyStage = state.stage): boolean {
  return stage === 'retrieval' || stage === 'guards' || stage === 'router' || stage === 'response' || stage === 'refused';
}
