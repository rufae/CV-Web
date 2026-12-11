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
