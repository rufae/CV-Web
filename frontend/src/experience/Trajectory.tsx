import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { TRAJECTORY_NODES, TRAJECTORY_WINDOW, layoutFit } from './layout';
import { query } from './query-state';
import { nodeCoreTexture, nodeHaloTexture } from './sprites';
import { useExperience } from './store';

const CYAN_HEX = '#38bdf8';
const LIT_HEX = '#e2f4ff';
/** Opacidades base de cada sprite (núcleo / halo). */
const CORE_OPACITY = 0.9;
const HALO_OPACITY = 0.12;

/** Nodo del hilo de trayectoria: se enciende al paso de la consulta y
 *  resalta cuando su entrada DOM está en foco (hover/foco/centro del scroll),
 *  atenuando los demás. Sprites (no esferas): círculos perfectos off-axis. */
function TrajectoryNode({ position, index }: { position: [number, number, number]; index: number }) {
  const group = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const lit = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  const base = useMemo(() => new THREE.Color(CYAN_HEX), []);
  const litColor = useMemo(() => new THREE.Color(LIT_HEX), []);
  const core = nodeCoreTexture();
  const halo = nodeHaloTexture();

  useFrame((_, delta) => {
    const obj = group.current;
    if (obj === null) return;
    obj.getWorldPosition(world);
    const near = world.distanceTo(query.pos) < 1.8 ? 1 : 0;
    lit.current += (near - lit.current) * Math.min(1, delta * (near ? 8 : 1.4));

    // Resaltado por entrada DOM: el foco ilumina SU nodo y atenúa los demás.
    const focus = useExperience.getState().trajFocus;
    const isFocus = focus === index;
    const dimmed = focus !== null && !isFocus;
    const level = Math.max(lit.current, isFocus ? 1 : 0);
    const dim = dimmed ? 0.3 : 1;
    // Fade de la ventana desde el padre (un solo escritor de opacidad).
    const fade = (obj.parent?.userData['fade'] as number | undefined) ?? 1;

    const coreMat = coreRef.current?.material as THREE.SpriteMaterial | undefined;
    if (coreMat !== undefined) {
      coreMat.color.lerpColors(base, litColor, level);
      coreMat.opacity = (CORE_OPACITY + level * 0.3) * dim * fade;
    }
    const haloMat = haloRef.current?.material as THREE.SpriteMaterial | undefined;
    if (haloMat !== undefined) {
      haloMat.color.lerpColors(base, litColor, level);
      haloMat.opacity = (HALO_OPACITY + level * 0.3) * dim * fade;
    }
    obj.scale.setScalar(1 + level * 0.35);
  });

  return (
    <group ref={group} position={position}>
      <sprite ref={coreRef} scale={[0.18, 0.18, 1]}>
        <spriteMaterial map={core} color={CYAN_HEX} transparent opacity={CORE_OPACITY} depthWrite={false} />
      </sprite>
      <sprite ref={haloRef} scale={[0.45, 0.45, 1]}>
        <spriteMaterial map={halo} color={CYAN_HEX} transparent opacity={HALO_OPACITY} depthWrite={false} />
      </sprite>
    </group>
  );
}

/**
 * Hilo de luz de la trayectoria: DAM → prácticas → Full Stack → Máster.
 *
 * Los nodos se reparten a lo largo del eje Z (el viaje de la cámara) y se
 * mantienen en la mitad DERECHA del encuadre: el hilo DOM con el detalle vive
 * a la izquierda y no deben cruzarse. Las posiciones verticales están
 * CALCULADAS para que cada nodo caiga a la altura de su entrada DOM (medido:
 * desfase final ≤ 7 px). Solo se ve en la escena 3 (fade). Las posiciones
 * salen de `layout.ts` (origen único de coordenadas) y las fechas de las
 * entradas de `facts.json` (vault).
 */
export function Trajectory() {
  const groupRef = useRef<THREE.Group>(null);
  const { size } = useThree();
  const fit = layoutFit(size.width, size.height);
  useWindowFade(groupRef, TRAJECTORY_WINDOW, undefined, 2.5, false);

  return (
    <group ref={groupRef} scale={fit}>
      <Line points={TRAJECTORY_NODES} color={CYAN_HEX} lineWidth={1.4} transparent opacity={0.55} />
      {TRAJECTORY_NODES.map((p, i) => (
        <TrajectoryNode key={i} position={p} index={i} />
      ))}
    </group>
  );
}
