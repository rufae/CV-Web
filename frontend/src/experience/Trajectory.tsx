import { Line } from '@react-three/drei';

const NODES: [number, number, number][] = [
  [-3.2, 0.6, -9],
  [-1.1, -0.3, -9.8],
  [1.1, 0.5, -10.6],
  [3.2, -0.2, -11.4],
];
const CYAN = '#38bdf8';

/** Hilo de luz (spline) de la trayectoria: DAM → prácticas → Full Stack → Máster. */
export function Trajectory() {
  return (
    <group>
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
