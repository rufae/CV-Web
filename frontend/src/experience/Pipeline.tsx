import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

import { useApiStatus } from '@/features/chat/useApiStatus';

import { getJourney } from './chat-journey';
import { useWindowFade } from './fade';
import {
  DELL_OFFSET,
  GPU_OFFSET,
  PIPELINE_Z,
  ROUTER_X,
  STAGE_X,
  layoutFit,
  pipelineGroupY,
} from './layout';
import { spriteScaleForPx } from './query-overlap';
import { query } from './query-state';
import { nodeCoreTexture, nodeHaloTexture } from './sprites';
import { WorldLabels, type WorldLabelSpec } from './WorldLabels';

const CYAN = new THREE.Color('#38bdf8');
const DIM = new THREE.Color('#334155');
/** Peligro: recorrido cortado en guardarraíles (refusal). */
const DANGER = new THREE.Color('#f87171');
/** Tamaño en PANTALLA (px CSS) de los nodos: constante a cualquier distancia.
 *  Antes eran unidades de mundo con atenuación: al acercarse la cámara en la
 *  transición a la escena 3 crecían hasta 280 px y salían "dos nodos
 *  brillantes a los lados del titular". */
const STAGE_CORE_PX = 32;
const STAGE_HALO_PX = 80;
const SUB_CORE_PX = 24;
const SUB_HALO_PX = 60;

export interface PipelineLabels {
  retrieval: string;
  guards: string;
  router: string;
  response: string;
  gpu: string;
  dell: string;
}


/**
 * Nodo del pipeline. Además del estado de tier, se ENCIENDE cuando la consulta
 * pasa por él (`query.pos` en el propio frame) y se atenúa después: el grafo
 * cuenta el recorrido. Los nodos son SPRITES (quads a cámara) con
 * `sizeAttenuation: false`: círculos perfectos en cualquier off-axis y tamaño
 * en px CONSTANTE (medido: la esfera se aplastaba 36×31 y con atenuación los
 * nodos llegaban a 280 px al acercarse la cámara).
 */
function Node({
  position,
  active,
  index = -1,
  corePx = STAGE_CORE_PX,
  haloPx = STAGE_HALO_PX,
}: {
  position: [number, number, number];
  active?: boolean;
  /** Índice de etapa (0..3): el 1 es guardarraíles (punto de corte). */
  index?: number;
  corePx?: number;
  haloPx?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const lit = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  const worldScale = useMemo(() => new THREE.Vector3(), []);
  const core = nodeCoreTexture();
  const halo = nodeHaloTexture();
  const { camera, size } = useThree();
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;

  useFrame((_, delta) => {
    const obj = group.current;
    if (obj === null) return;
    obj.getWorldPosition(world);
    const near = world.distanceTo(query.pos) < 1.6 ? 1 : 0;
    lit.current += (near - lit.current) * Math.min(1, delta * (near ? 8 : 1.4));
    const level = Math.max(active === true ? 1 : 0, lit.current);
    // El fade de la ventana lo aporta el padre (userData.fade): un solo
    // escritor de opacidad por material (aquí nos declaramos responsables).
    const fade = (obj.parent?.userData['fade'] as number | undefined) ?? 1;
    // Rechazo del chat: guardarraíles (etapa 1) se queda en color de peligro.
    const danger = getJourney().stage === 'refused' && index === 1;
    const from = danger ? DANGER : DIM;
    const to = danger ? DANGER : CYAN;

    const coreMat = coreRef.current?.material as THREE.SpriteMaterial | undefined;
    if (coreMat !== undefined) {
      coreMat.userData['selfManaged'] = true;
      coreMat.color.lerpColors(from, to, danger ? 1 : level);
      coreMat.opacity = ((danger ? 0.95 : 0.6 + 0.35 * level)) * fade;
    }
    const haloMat = haloRef.current?.material as THREE.SpriteMaterial | undefined;
    if (haloMat !== undefined) {
      haloMat.userData['selfManaged'] = true;
      haloMat.color.lerpColors(from, to, danger ? 1 : level);
      haloMat.opacity = ((danger ? 0.3 : 0.06 + 0.24 * level)) * fade;
    }

    // Tamaño CONSTANTE en px: la escala local compensa la escala de mundo
    // (fit del grupo) y el pulso se aplica en px, no en unidades de mundo.
    obj.getWorldScale(worldScale);
    const k = Math.abs(worldScale.x) > 1e-6 ? 1 / worldScale.x : 1;
    const pulse = 1 + lit.current * 0.3;
    const coreScale = spriteScaleForPx(corePx * pulse, fov, size.height) * k;
    const haloScale = spriteScaleForPx(haloPx * pulse, fov, size.height) * k;
    if (coreRef.current !== null) coreRef.current.scale.set(coreScale, coreScale, 1);
    if (haloRef.current !== null) haloRef.current.scale.set(haloScale, haloScale, 1);
  });

  return (
    <group ref={group} position={position}>
      <sprite ref={coreRef} scale={[0.001, 0.001, 1]}>
        <spriteMaterial
          map={core}
          color={active === true ? CYAN : DIM}
          transparent
          opacity={active === true ? 0.95 : 0.6}
          depthWrite={false}
          sizeAttenuation={false}
        />
      </sprite>
      <sprite ref={haloRef} scale={[0.001, 0.001, 1]}>
        <spriteMaterial
          map={halo}
          color={active === true ? CYAN : DIM}
          transparent
          opacity={active === true ? 0.16 : 0.06}
          depthWrite={false}
          sizeAttenuation={false}
        />
      </sprite>
    </group>
  );
}

/** Haz de bifurcación (router → GPU/Dell): se enciende al cruzarlo. */
function BranchBeam({
  from,
  to,
  active,
}: {
  from: [number, number, number];
  to: [number, number, number];
  active: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const lit = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  const baseColor = useMemo(() => new THREE.Color(active ? '#38bdf8' : '#334155'), [active]);
  const litColor = useMemo(() => new THREE.Color('#7dd3fc'), []);

  useFrame((_, delta) => {
    const obj = group.current;
    if (obj === null) return;
    obj.getWorldPosition(world);
    const near = world.distanceTo(query.pos) < 1.6 ? 1 : 0;
    lit.current += (near - lit.current) * Math.min(1, delta * (near ? 8 : 1.4));
    obj.traverse((child) => {
      if (child === obj) return;
      const mat = (child as THREE.Mesh).material as THREE.LineBasicMaterial | undefined;
      if (mat === undefined || !mat.isLineBasicMaterial) return;
      // Este haz calcula SU opacidad (estado + fade): un solo escritor.
      mat.userData['selfManaged'] = true;
      const fade = (obj.parent?.userData['fade'] as number | undefined) ?? 1;
      mat.opacity = ((active ? 0.6 : 0.2) + lit.current * 0.35) * fade;
      mat.color.lerpColors(baseColor, litColor, lit.current);
    });
  });

  return (
    <group ref={group}>
      <Line points={[from, to]} color={active ? '#38bdf8' : '#334155'} lineWidth={1.4} transparent opacity={active ? 0.6 : 0.2} />
    </group>
  );
}

/** Pipeline 3D del AI Lab: 4 nodos etiquetados + haces + sub-nodos GPU/Dell. */
export function Pipeline({ labels }: { labels: PipelineLabels }) {
  const status = useApiStatus(true);
  const groupRef = useRef<THREE.Group>(null);
  const layerRef = useRef<HTMLElement | null>(null);
  const { size } = useThree();

  const fit = layoutFit(size.width, size.height);
  const groupY = pipelineGroupY(size.width);

  // Fade del grafo propagado a la capa de etiquetas (una escritura por frame,
  // y solo cuando cambia). Fuera de la ventana la capa queda oculta: ni
  // opacidad 0 pintando por encima del DOM de otra escena.
  useWindowFade(groupRef, 'pipeline', (fade) => {
    layerRef.current ??= document.querySelector<HTMLElement>('.world-labels');
    const layer = layerRef.current;
    if (layer === null) return;
    layer.style.opacity = String(fade);
    layer.style.visibility = fade > 0 ? 'visible' : 'hidden';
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
    // En pantallas estrechas las etiquetas de etapa se escalonan en dos filas:
    // con el grafo reducido, cuatro nombres de 12 px en fila se pisan. El
    // desfase va en unidades LOCALES (el grupo se encoge con `fit`). Las
    // etiquetas de GPU/Dell también se escalonan y quedan por debajo.
    const narrow = size.width < 640;
    const stagger = narrow ? 1.6 : 0;
    return [
      ...STAGE_X.map((x, i) => ({
        position: [x, -0.38 - (i % 2 === 1 ? stagger : 0), 0] as [number, number, number],
        text: stageLabels[i],
        active: i === 2 ? stageActive : true,
      })),
      {
        position: [GPU_OFFSET[0], GPU_OFFSET[1] - 0.3 - (narrow ? stagger : 0), 0] as [number, number, number],
        text: labels.gpu,
        active: gpuActive,
      },
      {
        position: [DELL_OFFSET[0], DELL_OFFSET[1] - 0.3 - (narrow ? stagger : 0), 0] as [number, number, number],
        text: labels.dell,
        active: dellActive,
      },
    ];
  }, [labels, stageActive, gpuActive, dellActive, size.width]);

  const router: [number, number, number] = [ROUTER_X, 0, 0];

  return (
    <group ref={groupRef} position={[0, groupY, PIPELINE_Z]} scale={fit}>
      <WorldLabels specs={specs} parent={groupRef} />

      {/* Nodos de etapa */}
      {STAGE_X.map((x, i) => (
        <Node key={i} position={[x, 0, 0]} active={i === 2 ? stageActive : true} index={i} />
      ))}

      {/* Haces entre etapas (más legibles: grosor y opacidad al alza) */}
      {STAGE_X.slice(0, -1).map((x, i) => (
        <Line
          key={`beam-${i}`}
          points={[
            [x, 0, 0],
            [STAGE_X[i + 1], 0, 0],
          ]}
          color={CYAN}
          lineWidth={1.6}
          transparent
          opacity={0.6}
        />
      ))}

      {/* Router → GPU / Dell */}
      <Node
        position={[GPU_OFFSET[0], GPU_OFFSET[1], 0]}
        active={gpuActive}
        corePx={SUB_CORE_PX}
        haloPx={SUB_HALO_PX}
      />
      <Node
        position={[DELL_OFFSET[0], DELL_OFFSET[1], 0]}
        active={dellActive}
        corePx={SUB_CORE_PX}
        haloPx={SUB_HALO_PX}
      />
      <BranchBeam from={router} to={[GPU_OFFSET[0], GPU_OFFSET[1], 0]} active={gpuActive} />
      <BranchBeam from={router} to={[DELL_OFFSET[0], DELL_OFFSET[1], 0]} active={dellActive} />

      {/* Estado (solo para el árbol; la etiqueta visible está en el DOM) */}
      <mesh visible={false} name={`gpu:${towerState ?? 'unknown'} dell:${dellState ?? 'unknown'}`}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
      </mesh>
    </group>
  );
}
