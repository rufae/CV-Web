/**
 * Ventanas de visibilidad de los grupos 3D (Bloque 1 · ronda 4).
 *
 * La cámara recorre todo el eje Z durante el viaje, así que un objeto solo
 * puede verse en SU escena: fuera de su ventana debe estar a opacidad 0 y con
 * `visible = false` (incluidos haces, líneas y sprites hijos).
 *
 * El fade es una FUNCIÓN DEL PROGRESO (no un integrador con tiempo): barrer
 * 0 → 1 da exactamente el mismo estado que el scroll real, lo que permite el
 * test numérico de exclusividad y elimina el arrastre de ~1 s que hacía que
 * la línea del pipeline cruzara el listado de Trayectoria en las transiciones.
 *
 * Reglas derivadas de los límites de escena (`scene = round(u · 5)`):
 *  · la ventana VISIBLE de un grupo (`core ± ramp`) debe caer dentro del
 *    intervalo de progreso de SU escena;
 *  · dos grupos de escena nunca solapan (si tocan, ambos valen 0);
 *  · `cloud` y `query` son AMBIENTE: acompañan todo el viaje (la nube es el
 *    espacio de embeddings en sí; la consulta es el hilo conductor). Su
 *    tamaño proyectado ya está limitado (1–6 px la nube, ≤ 64 px la consulta).
 */

export type GroupName = 'cloud' | 'pipeline' | 'trajectory' | 'converge' | 'query';

export interface GroupWindow {
  /** Escena a la que pertenece; `null` = ambiente (todas las escenas). */
  scene: number | null;
  /** Tramo con opacidad 1. */
  core: [number, number];
  /** Rampas de entrada/salida en unidades de progreso (0 = sin rampa). */
  ramp: number;
}

/** Núcleo = tramo con opacidad 1; la rampa se aplica hacia fuera. */
const RAMP = 0.03;

export const GROUP_WINDOWS: Record<GroupName, GroupWindow> = {
  // Escena 2 (u = 0,4): visible en [0,30 · 0,50] = núcleo [0,33 · 0,47].
  pipeline: { scene: 2, core: [0.33, 0.47], ramp: RAMP },
  // Escena 3 (u = 0,6): visible en [0,50 · 0,70].
  trajectory: { scene: 3, core: [0.53, 0.67], ramp: RAMP },
  // Escena 5 (u = 1,0): visible desde 0,90 (la 4 —la órbita— queda limpia).
  converge: { scene: 5, core: [0.93, 1], ramp: RAMP },
  // Ambiente: la nube de embeddings y la consulta recorren todo el viaje.
  cloud: { scene: null, core: [0, 1], ramp: 0 },
  query: { scene: null, core: [0, 1], ramp: 0 },
};

/** Grupos con escena propia (los que el test de exclusividad vigila). */
export const SCENE_GROUPS: GroupName[] = (Object.keys(GROUP_WINDOWS) as GroupName[]).filter(
  (name) => GROUP_WINDOWS[name].scene !== null,
);

/**
 * Opacidad de un grupo para un progreso dado (pura, sin tiempo).
 *
 * 1 dentro del núcleo; caída suave (smoothstep) en las rampas; 0 fuera.
 * Con rampa 0 solo se enciende dentro del núcleo.
 */
export function windowFade(progress: number, window: GroupWindow): number {
  const [a, b] = window.core;
  if (progress >= a && progress <= b) return 1;
  const ramp = window.ramp;
  if (ramp <= 0) return 0;
  const distance = progress < a ? a - progress : progress - b;
  if (distance >= ramp) return 0;
  const t = distance / ramp;
  return 1 - t * t * (3 - 2 * t);
}

/** Intervalo de progreso en el que un grupo tiene opacidad > 0. */
export function visibleRange(window: GroupWindow): [number, number] {
  return [window.core[0] - window.ramp, window.core[1] + window.ramp];
}

/** Sonda por grupo para los tests e2e (solo lectura, no renderiza nada). */
export interface GroupProbe {
  /** Opacidad actual del grupo (0..1). */
  fade: number;
  /** Rect proyectado en px CSS del grupo; `null` si no calculable/ambiente. */
  rect: { x: number; y: number; w: number; h: number } | null;
  /** Escena a la que pertenece (null = ambiente). */
  scene: number | null;
}

declare global {
  interface Window {
    __visibilityProbe?: Partial<Record<GroupName, GroupProbe>>;
  }
}
