import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { useApiStatus } from '@/features/chat/useApiStatus';

import { layoutFit, pipelineGroupY, queryPath, queryPositionAt } from './layout';
import { query } from './query-state';
import { useExperience } from './store';

/**
 * LA CONSULTA: partícula luminosa (núcleo blanco + halo cian) que es el hilo
 * conductor de toda la experiencia. Su posición ES el playhead del scroll: no
 * tiene bucle propio, solo el recorrido del viaje (más una respiración sutil
 * en la escena 0).
 *
 * `query` es un módulo compartido (como `pointer`): Pipeline y Trajectory lo
 * leen en su `useFrame` para iluminar los nodos por los que pasa, sin
 * re-renderizar React.
 */
const CORE = '#ffffff';
const HALO = '#38bdf8';

export function Query() {
  const progress = useExperience((state) => state.progress);
  const sources = useExperience((state) => state.sources);
  const status = useApiStatus(true);
  const { size } = useThree();

  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const breath = useRef(0);
  const prevSources = useRef(sources);

  const fit = layoutFit(size.width, size.height);
  const groupY = pipelineGroupY(size.width);
  const branch = status?.tier === 'cpu' ? 'cpu' : 'gpu';
  const path = useMemo(() => queryPath(fit, groupY, branch), [fit, groupY, branch]);

  // Al llegar una respuesta del chat, la consulta se enciende un instante
  // (misma integración que los chunks fuente que se iluminan en la nube).
  useEffect(() => {
    if (sources !== prevSources.current) {
      prevSources.current = sources;
      if (sources.length > 0) query.boost = 1;
    }
  }, [sources]);

  useFrame((state, delta) => {
    queryPositionAt(path, progress, query.pos);

    // Respiración en la escena 0 (la consulta "nace" junto al CTA).
    const inScene0 = progress < 0.12;
    breath.current += delta * (inScene0 ? 1.6 : 0);
    const pulse = inScene0 ? 1 + Math.sin(breath.current) * 0.12 : 1;

    // Destello al recibir fuentes: sube rápido y se apaga solo.
    query.boost = Math.max(0, query.boost - delta * 1.6);
    const glow = 1 + query.boost * 1.4;

    if (groupRef.current !== null) {
      // Sutil paralaje: la consulta reacciona al puntero como la cámara.
      groupRef.current.position.set(
        query.pos.x + state.pointer.x * 0.12,
        query.pos.y + state.pointer.y * 0.08,
        query.pos.z,
      );
      groupRef.current.scale.setScalar(pulse * glow);
    }
    if (coreRef.current !== null) {
      (coreRef.current.material as THREE.MeshBasicMaterial).opacity = 0.85 + query.boost * 0.15;
    }
    if (haloRef.current !== null) {
      (haloRef.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + query.boost * 0.3;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Halo cian (suave, sin bloom por defecto) */}
      <mesh ref={haloRef}>
        <sphereGeometry args={[0.34, 24, 24]} />
        <meshBasicMaterial color={HALO} transparent opacity={0.16} depthWrite={false} />
      </mesh>
      {/* Núcleo blanco */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshBasicMaterial color={CORE} transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  );
}
