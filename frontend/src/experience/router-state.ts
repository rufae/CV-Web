/** Estado de un nodo en `/api/status`. */
export type NodeState = 'up' | 'degraded' | 'down' | undefined;

export interface RouterRow {
  key: 'tower' | 'dell';
  /** El nodo responde (up o degraded). */
  up: boolean;
  /** Atendió la última petición: es el ÚNICO que puede mostrar "atendiendo". */
  serving: boolean;
}

export interface RouterView {
  /** Ningún nodo responde: estado "sin conexión" (color de peligro). */
  offline: boolean;
  serving: 'tower' | 'dell' | null;
  rows: RouterRow[];
}

/**
 * Estado del router derivado de `/api/status`: UN único estado principal.
 *
 * - Si ninguno responde → `offline` (sin filas).
 * - Si ambos responden → resalta SOLO el que atendió la última petición
 *   (el tier del servicio); el otro queda "en espera". Prohibido dos "activo".
 * - Si solo uno responde → ese atiende.
 */
export function routerView(
  towerState: NodeState,
  dellState: NodeState,
  tier: string | undefined,
): RouterView {
  const towerUp = towerState === 'up' || towerState === 'degraded';
  const dellUp = dellState === 'up' || dellState === 'degraded';

  if (!towerUp && !dellUp) {
    return { offline: true, serving: null, rows: [] };
  }

  const servedByGpu = tier === 'gpu';
  const serving: 'tower' | 'dell' =
    servedByGpu && towerUp ? 'tower' : !servedByGpu && dellUp ? 'dell' : towerUp ? 'tower' : 'dell';

  return {
    offline: false,
    serving,
    rows: [
      { key: 'tower', up: towerUp, serving: serving === 'tower' },
      { key: 'dell', up: dellUp, serving: serving === 'dell' },
    ],
  };
}
