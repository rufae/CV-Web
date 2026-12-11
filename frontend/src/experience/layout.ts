import * as THREE from 'three';

/**
 * Coordenadas de la experiencia en un SOLO sitio: el grafo del pipeline, el
 * hilo de trayectoria, la señal de convergencia y el recorrido de la consulta
 * se derivan de aquí. Así la consulta, los nodos y las etiquetas comparten el
 * mismo vector y no pueden desalinearse (origen único de coordenadas).
 */

/** Ajuste del grafo en pantallas estrechas (misma fórmula para todos). */
export function layoutFit(width: number, height: number): number {
  return Math.min(1, Math.max(0.3, width / height / 1.6));
}

// ---------- Escena 2 · pipeline ----------
export const PIPELINE_GROUP: [number, number, number] = [0, -1.4, -10.3];
export const STAGE_X = [-4.2, -1.4, 1.4, 4.2];
export const ROUTER_X = STAGE_X[2];
export const GPU_OFFSET: [number, number] = [0.4, -1.4];
export const DELL_OFFSET: [number, number] = [2.4, -1.4];
/** Ventana de progreso en la que el grafo es visible (fade por escena). */
export const PIPELINE_WINDOW: [number, number] = [0.27, 0.53];

/** Posición MUNDO de un nodo del pipeline (aplica el ajuste de pantalla). */
export function stageWorld(x: number, fit: number): [number, number, number] {
  return [PIPELINE_GROUP[0] + x * fit, PIPELINE_GROUP[1], PIPELINE_GROUP[2]];
}

export function gpuWorld(fit: number): [number, number, number] {
  return [PIPELINE_GROUP[0] + GPU_OFFSET[0] * fit, PIPELINE_GROUP[1] + GPU_OFFSET[1], PIPELINE_GROUP[2]];
}

export function dellWorld(fit: number): [number, number, number] {
  return [PIPELINE_GROUP[0] + DELL_OFFSET[0] * fit, PIPELINE_GROUP[1] + DELL_OFFSET[1], PIPELINE_GROUP[2]];
}

// ---------- Escena 3 · trayectoria ----------
export const TRAJECTORY_NODES: [number, number, number][] = [
  [1.18, 0.52, -12.89],
  [1.93, -0.06, -13.96],
  [2.74, -1.0, -15.06],
  [3.54, -2.25, -16.2],
];
export const TRAJECTORY_WINDOW: [number, number] = [0.53, 0.82];

export function trajectoryWorld(index: number, fit: number): [number, number, number] {
  const node = TRAJECTORY_NODES[index];
  return [node[0] * fit, node[1] * fit, node[2]];
}

// ---------- Escena 5 · señal de convergencia ----------
export const CONVERGE_POS: [number, number, number] = [1.4, 0.5, -26];
export const CONVERGE_WINDOW: [number, number] = [0.72, 1.01];

// ---------- La consulta (hilo conductor) ----------
export interface QueryKeyframe {
  /** Progreso de scroll (0..1). */
  at: number;
  p: [number, number, number];
}

/**
 * Recorrido de la consulta a lo largo de todo el viaje (el playhead hecho
 * partícula). Los tramos de pipeline/trayectoria usan los MISMOS vectores que
 * los grafos; `branch` decide la bifurcación en el router según qué nodo
 * atendió la última petición (`/api/status`).
 */
export function queryPath(fit: number, branch: 'gpu' | 'cpu'): QueryKeyframe[] {
  const branchPos = branch === 'gpu' ? gpuWorld(fit) : dellWorld(fit);
  return [
    // Escena 0: nace junto al CTA y respira (lejos de la cámara: sutil).
    { at: 0.0, p: [1.25, -0.78, 9] },
    { at: 0.12, p: [1.25, -0.78, 9] },
    // Escena 1: atraviesa la constelación de proyectos.
    { at: 0.2, p: [-1.7, 0.55, -1.0] },
    { at: 0.3, p: [1.7, -0.55, -1.8] },
    // Escena 2: recorre los cuatro nodos y se bifurca en el router.
    { at: 0.34, p: stageWorld(STAGE_X[0], fit) },
    { at: 0.38, p: stageWorld(STAGE_X[1], fit) },
    { at: 0.42, p: stageWorld(ROUTER_X, fit) },
    { at: 0.47, p: branchPos },
    // Escena 3: sigue el hilo de trayectoria.
    { at: 0.55, p: trajectoryWorld(0, fit) },
    { at: 0.59, p: trajectoryWorld(1, fit) },
    { at: 0.63, p: trajectoryWorld(2, fit) },
    { at: 0.67, p: trajectoryWorld(3, fit) },
    // Escena 4: cruza el espacio del stack.
    { at: 0.8, p: [0.5, 0.2, -20] },
    // Escena 5: converge en la señal.
    { at: 1.0, p: CONVERGE_POS },
  ];
}

/** Interpola la posición de la consulta para un progreso u (suave entre tramos). */
export function queryPositionAt(path: QueryKeyframe[], u: number, out: THREE.Vector3): THREE.Vector3 {
  const t = Math.min(1, Math.max(0, u));
  let i = 0;
  while (i < path.length - 2 && t > path[i + 1].at) i++;
  const a = path[i];
  const b = path[i + 1];
  const span = b.at - a.at;
  const f = span > 0 ? Math.min(1, Math.max(0, (t - a.at) / span)) : 0;
  // smoothstep: entra y sale de cada tramo sin esquinas.
  const s = f * f * (3 - 2 * f);
  return out.set(
    a.p[0] + (b.p[0] - a.p[0]) * s,
    a.p[1] + (b.p[1] - a.p[1]) * s,
    a.p[2] + (b.p[2] - a.p[2]) * s,
  );
}
