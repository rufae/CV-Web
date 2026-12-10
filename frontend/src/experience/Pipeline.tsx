import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

import { useApiStatus } from '@/features/chat/useApiStatus';

import { useWindowFade } from './fade';
import { WorldLabels, type WorldLabelSpec } from './WorldLabels';

/** Posiciones X de los 4 nodos del pipeline (Recuperación→Guardarraíles→Router→Respuesta). */
const STAGE_X = [-4.2, -1.4, 1.4, 4.2];
const ROUTER_X = STAGE_X[2];
const GPU = new THREE.Vector3(0.4, -1.4, 0);
const DELL = new THREE.Vector3(2.4, -1.4, 0);
const CYAN = '#38bdf8';
const DIM = '#334155';

/** El grafo vive a ~7 u por delante de la cámara de la escena 2 (waypoint 2):
 *  centrado en su franja baja, SIN cruzar la franja de cifras. La ventana de
 *  progreso lo muestra solo durante la escena 2 (fade, sin montar/desmontar). */
const GROUP_POS: [number, number, number] = [0, -1.4, -10.3];
const WINDOW: [number, number] = [0.27, 0.53];

export interface PipelineLabels {
  retrieval: string;
  guards: string;
  router: string;
  response: string;
  gpu: string;
  dell: string;
}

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

/** Pipeline 3D del AI Lab: 4 nodos etiquetados + haces + sub-nodos GPU/Dell en vivo. */
export function Pipeline({ labels }: { labels: PipelineLabels }) {
  const status = useApiStatus(true);
  const groupRef = useRef<THREE.Group>(null);
  const layerRef = useRef<HTMLElement | null>(null);
  const { size } = useThree();

  // El grafo se encoge en pantallas estrechas para no salirse del encuadre.
  const fit = Math.min(1, Math.max(0.3, size.width / size.height / 1.6));

  // Fade del grafo propagado a la capa de etiquetas (una escritura por frame).
  useWindowFade(groupRef, WINDOW, (fade) => {
    layerRef.current ??= document.querySelector<HTMLElement>('.world-labels');
    if (layerRef.current !== null) layerRef.current.style.opacity = String(fade);
  });

  const tier = status?.tier;
  const providers = status?.providers ?? [];
  const towerState = providers.find((p) => p.name === 'tower')?.state;
  const dellState = providers.find((p) => p.name === 'dell')?.state;
  const gpuActive = tier === 'gpu';
  const dellActive = tier === 'cpu';
  const stageActive = gpuActive || dellActive;

  const specs = useMemo<WorldLabelSpec[]>(() => {
    const stageLabels = [labels.retrieval, labels.guards, labels.router, labels.response];
    // En pantallas estrechas las etiquetas se escalonan en dos filas: con el
    // grafo reducido, cuatro nombres de 12 px en fila se pisan. El desfase va
    // en unidades LOCALES (el grupo se encoge con `fit`). Las etiquetas de
    // GPU/Dell se omiten ahí: la línea de estado del router ya las nombra.
    const narrow = size.width < 640;
    const stagger = narrow ? 1.6 : 0;
    return [
      ...STAGE_X.map((x, i) => ({
        position: [x, -0.38 - (i % 2 === 1 ? stagger : 0), 0] as [number, number, number],
        text: stageLabels[i],
        active: i === 2 ? stageActive : true,
      })),
      ...(narrow
        ? []
        : [
            { position: [GPU.x, GPU.y - 0.3, 0] as [number, number, number], text: labels.gpu, active: gpuActive },
            { position: [DELL.x, DELL.y - 0.3, 0] as [number, number, number], text: labels.dell, active: dellActive },
          ]),
    ];
  }, [labels, stageActive, gpuActive, dellActive, size.width]);

  const router: [number, number, number] = [ROUTER_X, 0, 0];

  return (
    <group ref={groupRef} position={GROUP_POS} scale={fit}>
      <WorldLabels specs={specs} parent={groupRef} />

      {/* Nodos de etapa */}
      {STAGE_X.map((x, i) => (
        <Node key={i} position={[x, 0, 0]} active={i === 2 ? stageActive : true} />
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
