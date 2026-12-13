import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { damp3 } from 'maath/easing';

import { pointer } from './pointer';
import { useExperience } from './store';

/** Waypoint por escena (0..5). La cámara llega aquí cuando el titular de la
 *  escena está centrado (progreso = i/5). */
const WAYPOINTS = [
  new THREE.Vector3(0, 0, 15), // 0 arranque
  new THREE.Vector3(0, 0, 1.5), // 1 proyectos
  new THREE.Vector3(0, 0.7, -3.5), // 2 ai lab
  new THREE.Vector3(0, -0.7, -9.5), // 3 trayectoria
  new THREE.Vector3(0, 0, -16), // 4 stack
  new THREE.Vector3(0, 0, -22), // 5 contacto
];

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Interpola la posición objetivo para un progreso u (0..1) de escena. */
function targetAt(u: number, out: THREE.Vector3): THREE.Vector3 {
  const n = WAYPOINTS.length - 1;
  const seg = Math.min(n, Math.max(0, u)) * n;
  const i = Math.min(n - 1, Math.floor(seg));
  const f = smoothstep(seg - i);
  return out.lerpVectors(WAYPOINTS[i], WAYPOINTS[i + 1], f);
}

/** Cámara cinematográfica: sigue la escena activa con suavizado, sin saltos.
 *  `smoothTime` = tiempo aproximado hasta el objetivo (maath/damp3): 0,5 s
 *  deja la transición entre escenas en la franja 400–700 ms. */
export function CameraRig() {
  // Sin selector de progreso: el estado se lee en el frame (sin re-render).
  const posTarget = useRef(new THREE.Vector3().copy(WAYPOINTS[0]));
  const lookTarget = useRef(new THREE.Vector3().copy(WAYPOINTS[1]));
  const lookSmoothed = useRef(new THREE.Vector3().copy(WAYPOINTS[1]));

  useFrame((state, delta) => {
    const progress = useExperience.getState().progress;
    targetAt(progress, posTarget.current);
    posTarget.current.x += pointer.x * 0.45;
    posTarget.current.y += pointer.y * 0.28;
    damp3(state.camera.position, posTarget.current, 0.5, delta);

    // Punto de mira: SIEMPRE por delante de la posición (nunca degenerado).
    const n = WAYPOINTS.length - 1;
    const seg = Math.min(1, Math.max(0, progress)) * n;
    const idx = Math.min(n, Math.floor(seg) + 1);
    lookTarget.current.copy(WAYPOINTS[idx]);
    if (progress >= 0.999) lookTarget.current.z -= 6; // al final, mirar hacia delante
    lookTarget.current.x += pointer.x * 0.55;
    lookTarget.current.y += pointer.y * 0.3;
    damp3(lookSmoothed.current, lookTarget.current, 0.5, delta);
    state.camera.lookAt(lookSmoothed.current);
  });

  return null;
}
