import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { nodeHaloTexture } from './sprites';
import { useExperience } from './store';

const COUNT = 90;
const CYAN = '#38bdf8';

/** Los puntos convergen hacia una señal central al llegar a la escena 5.
 *  Solo se ve en su ventana (fade): la señal no asoma en otras escenas. */
export function Converge() {
  const progress = useExperience((state) => state.progress);
  const pointsRef = useRef<THREE.Points>(null);
  useWindowFade(pointsRef, [0.72, 1.01]);

  const { geometry, base } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const base = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      // Esfera dispersa alrededor del punto de convergencia.
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 3.5 + Math.random() * 2.5;
      const x = Math.sin(phi) * Math.cos(theta) * r;
      const y = Math.sin(phi) * Math.sin(theta) * r;
      const z = Math.cos(phi) * r;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, base };
  }, []);

  // Sin fugas: la geometría es creada a mano; se dispone al desmontar.
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    // 0 en la escena 4 (disperso) → 1 en la escena 5 (nube tensa alrededor de
    // la señal; nunca colapsa a un punto para seguir leyéndose como cúmulo).
    const t = Math.min(1, Math.max(0, (progress - 0.72) / 0.23));
    const ease = t * t * (3 - 2 * t);
    const factor = 0.22 + 0.78 * (1 - ease);
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3;
      arr[j] = base[j] * factor;
      arr[j + 1] = base[j + 1] * factor;
      arr[j + 2] = base[j + 2] * factor;
    }
    attr.needsUpdate = true;
    if (pointsRef.current) pointsRef.current.rotation.y = progress * 0.6;
  });

  return (
    <points ref={pointsRef} geometry={geometry} position={[1.4, 0.5, -26]}>
      {/* Mismo halo circular que la nube: sin el mapa, los points salen
          cuadrados (píxeles). */}
      <pointsMaterial
        size={0.06}
        color={CYAN}
        map={nodeHaloTexture()}
        transparent
        opacity={0.7}
        sizeAttenuation
        depthWrite={false}
      />
      {/* Señal central: punto pequeño con halo, no una bola sólida. */}
      <mesh>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#e2f4ff" transparent opacity={0.95} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.12} />
      </mesh>
    </points>
  );
}
