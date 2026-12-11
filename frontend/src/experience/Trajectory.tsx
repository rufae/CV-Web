import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { TRAJECTORY_NODES, TRAJECTORY_WINDOW, layoutFit } from './layout';
import { query } from './query-state';
import { nodeCoreTexture, nodeHaloTexture } from './sprites';

const CYAN_HEX = '#38bdf8';
const LIT_HEX = '#e2f4ff';

/** Nodo del hilo de trayectoria: se enciende al paso de la consulta.
 *  Sprites (no esferas): círculos perfectos también off-axis. */
function TrajectoryNode({ position }: { position: [number, number, number] }) {
  const group = useRef<THREE.Group>(null);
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
    obj.traverse((child) => {
      if (child === obj) return;
      const mat = (child as THREE.Sprite).material as THREE.SpriteMaterial | undefined;
      if (mat === undefined) return;
      if (mat.userData['baseOpacity'] === undefined) {
        mat.userData['baseOpacity'] = mat.opacity;
      }
      mat.color.lerpColors(base, litColor, lit.current);
      mat.opacity = (mat.userData['baseOpacity'] as number) + lit.current * 0.3;
    });
    obj.scale.setScalar(1 + lit.current * 0.35);
  });

  return (
    <group ref={group} position={position}>
      <sprite scale={[0.18, 0.18, 1]}>
        <spriteMaterial
          map={core}
          color={CYAN_HEX}
          transparent
          opacity={0.9}
          depthWrite={false}
          userData={{ baseOpacity: 0.9 }}
        />
      </sprite>
      <sprite scale={[0.45, 0.45, 1]}>
        <spriteMaterial
          map={halo}
          color={CYAN_HEX}
          transparent
          opacity={0.12}
          depthWrite={false}
          userData={{ baseOpacity: 0.12 }}
        />
      </sprite>
    </group>
  );
}

/**
 * Hilo de luz de la trayectoria: DAM → prácticas → Full Stack → Máster.
 *
 * Los nodos se reparten a lo largo del eje Z (el viaje de la cámara) y se
 * mantienen en la mitad DERECHA del encuadre: el hilo DOM con el detalle vive
 * a la izquierda y no deben cruzarse. Solo se ve en la escena 3 (fade). Las
 * posiciones salen de `layout.ts` (origen único de coordenadas).
 */
export function Trajectory() {
  const groupRef = useRef<THREE.Group>(null);
  const { size } = useThree();
  const fit = layoutFit(size.width, size.height);
  useWindowFade(groupRef, TRAJECTORY_WINDOW);

  return (
    <group ref={groupRef} scale={fit}>
      <Line points={TRAJECTORY_NODES} color={CYAN_HEX} lineWidth={1.4} transparent opacity={0.55} />
      {TRAJECTORY_NODES.map((p, i) => (
        <TrajectoryNode key={i} position={p} />
      ))}
    </group>
  );
}
