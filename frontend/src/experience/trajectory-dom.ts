/**
 * Enlace entre la trayectoria DOM (escena 3) y sus nodos 3D.
 *
 * El rect REAL de cada entrada del DOM es el origen único de coordenadas
 * verticales de su nodo 3D: el nodo se reproyecta cada frame para caer a la
 * altura del centro de su entrada (antes se calculaba a mano y el desfase
 * crecía hasta ~75 px). La sonda `__trajectoryProbe` la leen los tests e2e.
 */
export const TRAJECTORY_ENTRY_SELECTOR = '[data-traj-index]';

export interface TrajectoryProbeEntry {
  /** Centro proyectado del nodo 3D, en px CSS de viewport. */
  x: number;
  y: number;
}

declare global {
  interface Window {
    __trajectoryProbe?: Array<TrajectoryProbeEntry | undefined>;
  }
}
