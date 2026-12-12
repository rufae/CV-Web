import * as THREE from 'three';

/**
 * Estado vivo de LA CONSULTA (la partícula que recorre el viaje): posición y
 * destello. Es un módulo compartido al estilo de `pointer` — Pipeline y
 * Trajectory lo leen en su `useFrame` sin re-renderizar React.
 */
export const query = { pos: new THREE.Vector3(), boost: 0 };
