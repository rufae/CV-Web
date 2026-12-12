import * as THREE from 'three';

/**
 * Estado vivo de LA CONSULTA (la partícula que recorre el viaje): posición y
 * destello. Es un módulo compartido al estilo de `pointer` — Pipeline y
 * Trajectory lo leen en su `useFrame` sin re-renderizar React.
 */
export const query = { pos: new THREE.Vector3(), boost: 0 };

/** Pulso de "Respuesta": completa el recorrido de la consulta (contacto
 *  enviado). Se apaga solo en el frame de Query. */
export function pulseQuery(strength = 2): void {
  query.boost = Math.max(query.boost, strength);
}
