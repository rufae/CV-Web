import { Line } from '@react-three/drei';
import { useRef } from 'react';
import * as THREE from 'three';

import { useWindowFade } from './fade';

/** Hilo de luz de la trayectoria: DAM → prácticas → Full Stack → Máster.
 *  Los nodos se reparten a lo largo del eje Z (el viaje de la cámara) y solo
 *  se ven durante la escena 3 (fade por ventana de progreso). */
const NODES: [number, number, number][] = [
  [-2.4, 0.5, -12.8],
  [-0.8, -0.35, -14.5],
  [0.8, 0.4, -16.2],
  [2.4, -0.2, -17.9],
];
const CYAN = '#38bdf8';
const WINDOW: [number, number] = [0.53, 0.82];

export function Trajectory() {
  const groupRef = useRef<THREE.Group>(null);
  useWindowFade(groupRef, WINDOW);

  return (
    <group ref={groupRef}>
      <Line points={NODES} color={CYAN} lineWidth={1.4} transparent opacity={0.55} />
      {NODES.map((p, i) => (
        <group key={i} position={p}>
          <mesh>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshBasicMaterial color={CYAN} transparent opacity={0.9} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshBasicMaterial color={CYAN} transparent opacity={0.14} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
