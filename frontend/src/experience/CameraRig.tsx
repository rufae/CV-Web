import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { damp3 } from 'maath/easing';

import { pointer } from './pointer';
import { useExperience } from './store';

/** Waypoints de la cámara (una parada por escena). */
const WAYPOINTS: Array<[number, number, number]> = [
  [0, 0, 15], // 0 arranque — la nube se condensa
  [0, 0, 6], // 1 proyectos — entre constelaciones
  [0, 0, 1.5], //   dentro del cúmulo
  [0, 0.7, -3.5], // 2 ai lab — sigue el pipeline
  [0, -0.7, -9.5], // 3 trayectoria — baja por la spline
  [0, 0, -16], // 4 stack — orbital
  [0, 0, -22], // 5 contacto — converge
];

/** Cámara cinematográfica: sigue la curva con suavizado, sin saltos. */
export function CameraRig() {
  const progress = useExperience((state) => state.progress);

  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(WAYPOINTS.map((p) => new THREE.Vector3(...p))),
    [],
  );

  const posTarget = useRef(new THREE.Vector3(...WAYPOINTS[0]));
  const lookTarget = useRef(new THREE.Vector3(...WAYPOINTS[1]));
  const lookSmoothed = useRef(new THREE.Vector3(...WAYPOINTS[1]));

  useFrame((state, delta) => {
    const t = Math.min(1, Math.max(0, progress));

    // Posición sobre la curva + parallax sutil (±2°).
    curve.getPointAt(t, posTarget.current);
    posTarget.current.x += pointer.x * 0.45;
    posTarget.current.y += pointer.y * 0.28;
    damp3(state.camera.position, posTarget.current, 5.5, delta);

    // Mirada ligeramente por delante, con suavizado propio.
    curve.getPointAt(Math.min(1, t + 0.055), lookTarget.current);
    lookTarget.current.x += pointer.x * 0.55;
    lookTarget.current.y += pointer.y * 0.3;
    damp3(lookSmoothed.current, lookTarget.current, 5.5, delta);
    state.camera.lookAt(lookSmoothed.current);
  });

  return null;
}
