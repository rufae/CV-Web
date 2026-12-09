import { Line } from '@react-three/drei';
import * as THREE from 'three';

import { useApiStatus } from '@/features/chat/useApiStatus';

/** Posiciones X de los 4 nodos del pipeline (Recuperación→Guardarraíles→Router→Respuesta). */
const STAGE_X = [-4.2, -1.4, 1.4, 4.2];
const ROUTER_X = STAGE_X[2];
const GPU = new THREE.Vector3(0.4, -1.4, 0);
const DELL = new THREE.Vector3(2.4, -1.4, 0);
const CYAN = '#38bdf8';
const DIM = '#334155';

function Node({ position, active, size = 0.13 }: { position: [number, number, number]; active?: boolean; size?: number }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[size, 16, 16]} />
        <meshBasicMaterial color={active ? CYAN : DIM} transparent opacity={active ? 0.95 : 0.6} />
      </mesh>
      <mesh>
        <sphereGeometry args={[size * 2.4, 16, 16]} />
        <meshBasicMaterial color={active ? CYAN : DIM} transparent opacity={active ? 0.16 : 0.06} />
      </mesh>
    </group>
  );
}

/** Pipeline 3D del AI Lab: 4 nodos + haces + sub-nodos GPU/Dell en vivo. */
export function Pipeline() {
  const status = useApiStatus(true);
  const tier = status?.tier;
  const providers = status?.providers ?? [];
  const towerState = providers.find((p) => p.name === 'tower')?.state;
  const dellState = providers.find((p) => p.name === 'dell')?.state;
  const gpuActive = tier === 'gpu';
  const dellActive = tier === 'cpu';

  const router: [number, number, number] = [ROUTER_X, 0, 0];

  return (
    <group position={[0, 0.7, -6]}>
      {/* Nodos de etapa */}
      {STAGE_X.map((x, i) => (
        <Node key={i} position={[x, 0, 0]} active={i === 2 ? gpuActive || dellActive : true} />
      ))}

      {/* Haces entre etapas */}
      {STAGE_X.slice(0, -1).map((x, i) => (
        <Line
          key={`beam-${i}`}
          points={[
            [x, 0, 0],
            [STAGE_X[i + 1], 0, 0],
          ]}
          color={CYAN}
          lineWidth={1.2}
          transparent
          opacity={0.45}
        />
      ))}

      {/* Router → GPU / Dell */}
      <Node position={[GPU.x, GPU.y, 0]} active={gpuActive} size={0.1} />
      <Node position={[DELL.x, DELL.y, 0]} active={dellActive} size={0.1} />
      <Line
        points={[router, [GPU.x, GPU.y, 0]]}
        color={gpuActive ? CYAN : DIM}
        lineWidth={1}
        transparent
        opacity={gpuActive ? 0.6 : 0.2}
      />
      <Line
        points={[router, [DELL.x, DELL.y, 0]]}
        color={dellActive ? CYAN : DIM}
        lineWidth={1}
        transparent
        opacity={dellActive ? 0.6 : 0.2}
      />

      {/* Estado (solo para el árbol; la etiqueta visible está en el DOM) */}
      <mesh visible={false} name={`gpu:${towerState ?? 'unknown'} dell:${dellState ?? 'unknown'}`}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
      </mesh>
    </group>
  );
}
