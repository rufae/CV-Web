/**
 * Progreso y escena activa derivados de los CENTROS de cada sección en el DOM.
 *
 * Es la única fuente de verdad para la cámara, el nav y los marcadores: lo que
 * se cuenta aquí es exactamente lo que ve el usuario (la sección centrada).
 * `u` se normaliza para que el centro de la sección i sea exactamente i/(n-1).
 */
export function progressFromCenters(y: number, centers: number[]): { u: number; scene: number } {
  if (centers.length < 2) return { u: 0, scene: 0 };

  let i = 0;
  while (i < centers.length - 2 && y > centers[i + 1]) i++;
  const a = centers[i];
  const b = centers[i + 1];
  const f = b > a ? Math.min(1, Math.max(0, (y - a) / (b - a))) : 0;
  const u = (i + f) / (centers.length - 1);
  return { u, scene: Math.round(u * (centers.length - 1)) };
}
