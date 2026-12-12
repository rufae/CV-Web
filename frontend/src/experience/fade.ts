import { useFrame } from '@react-three/fiber';
import type { RefObject } from 'react';
import * as THREE from 'three';

import { useExperience } from './store';

/**
 * Ventana de visibilidad por escena: el grupo entra y sale con fade de opacidad
 * (sin desmontar, sin teletransportes). La cámara recorre el eje Z durante todo
 * el viaje, así que cada objeto 3D solo debe verse en SU escena.
 *
 * `onFade` propaga el fade a capas DOM ancladas (etiquetas de drei/Html).
 */
export function useWindowFade(
  ref: RefObject<THREE.Object3D | null>,
  window: [number, number],
  onFade?: (fade: number) => void,
  speed = 2.5,
  /** `false` cuando los hijos gestionan SU opacidad (nodos del pipeline/
   *  trayectoria): aquí solo se marca `visible` y se expone `userData.fade`
   *  para que no haya dos escritores del mismo material en el mismo frame. */
  manageMaterials = true,
): void {
  useFrame((_, delta) => {
    const group = ref.current;
    if (group === null) return;

    const progress = useExperience.getState().progress;
    const target = progress >= window[0] && progress <= window[1] ? 1 : 0;
    const k = Math.min(1, delta * speed);
    const fade = ((group.userData['fade'] as number | undefined) ?? 0) * (1 - k) + target * k;
    group.userData['fade'] = fade;

    group.visible = fade > 0.01;
    if (!manageMaterials) {
      onFade?.(fade);
      return;
    }
    group.traverse((obj) => {
      const material = (obj as THREE.Mesh).material as THREE.Material | undefined;
      if (material === undefined || !('opacity' in material)) return;
      if (material.userData['baseOpacity'] === undefined) {
        material.userData['baseOpacity'] = material.opacity;
        material.transparent = true;
      }
      material.opacity = (material.userData['baseOpacity'] as number) * fade;
    });

    onFade?.(fade);
  });
}
