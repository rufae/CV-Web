import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

import { useWindowFade } from './fade';

/** Hilo de luz de la trayectoria: DAM → prácticas → Full Stack → Máster.
 *
 *  Posiciones calculadas para que, con la cámara de la escena 3, el hilo
 *  caiga como una diagonal uniforme en la mitad DERECHA del encuadre (el hilo
 *  DOM con el detalle vive a la izquierda y no deben cruzarse). Solo se ve en
 *  su escena (fade por ventana de progreso). */
const NODES: [number, number, number][] = [
  [1.18, 0.52, -12.89],
  [1.93, -0.06, -13.96],
  [2.74, -1.0, -15.06],
  [3.54, -2.25, -16.2],
];
const CYAN = '#38bdf8';
const WINDOW: [number, number] = [0.53, 0.82];

export function Trajectory() {
  const groupRef = useRef<THREE.Group>(null);
  const { size } = useThree();
  const fit = Math.min(1, Math.max(0.3, size.width / size.height / 1.6));
  useWindowFade(groupRef, WINDOW);

  return (
    <group ref={groupRef} scale={fit}>
      <Line points={NODES} color={CYAN} lineWidth={1.4} transparent opacity={0.55} />
      {NODES.map((p, i) => (
        <group key={i} position={p}>
          <mesh>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshBasicMaterial color={CYAN} transparent opacity={0.9} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshBasicMaterial color={CYAN} transparent opacity={0.12} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
