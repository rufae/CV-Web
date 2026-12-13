import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { TRAJECTORY_NODES, layoutFit, trajectoryWorld } from './layout';
import { query } from './query-state';
import { spriteScaleForPx } from './query-overlap';
import { nodeCoreTexture, nodeHaloTexture } from './sprites';
import { useExperience } from './store';
import { TRAJECTORY_ENTRY_SELECTOR, type TrajectoryProbeEntry } from './trajectory-dom';

const CYAN_HEX = '#38bdf8';
const LIT_HEX = '#e2f4ff';
/** Opacidades base de cada sprite (núcleo / halo). */
const CORE_OPACITY = 0.9;
const HALO_OPACITY = 0.12;
/** Tamaño en PANTALLA (px CSS): igual para todos los nodos a cualquier z. */
const CORE_PX = 9;
const HALO_PX = 26;

interface TrajectoryNodeProps {
  position: [number, number, number];
  index: number;
  entries: RefObject<HTMLElement[]>;
}

/**
 * Nodo del hilo de trayectoria: se enciende al paso de la consulta y resalta
 * cuando su entrada DOM está en foco (hover/foco/centro del scroll),
 * atenuando los demás.
 *
 * · Su Y se corrige cada frame proyectando el rect REAL de su entrada DOM
 *   (único origen de coordenadas verticales; desviación < 6 px).
 * · Es un sprite con `sizeAttenuation: false`: mismo tamaño en pantalla para
 *   todos, sin nodos diminutos ni gigantes por estar más lejos de la cámara.
 */
function TrajectoryNode({ position, index, entries }: TrajectoryNodeProps) {
  const group = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const lit = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const base = useMemo(() => new THREE.Color(CYAN_HEX), []);
  const litColor = useMemo(() => new THREE.Color(LIT_HEX), []);
  const core = nodeCoreTexture();
  const halo = nodeHaloTexture();
  const { size, camera } = useThree();
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;

  useFrame((state, delta) => {
    const obj = group.current;
    if (obj === null) return;

    // 1 · Origen único vertical: el centro del rect de la entrada DOM.
    const entry = entries.current[index];
    if (entry !== undefined) {
      const rect = entry.getBoundingClientRect();
      if (rect.height > 0) {
        obj.getWorldPosition(world);
        projected.copy(world).project(state.camera);
        const targetY = rect.top + rect.height / 2;
        const targetNdcY = -(targetY / size.height) * 2 + 1;
        // Punto del rayo que proyecta en (x actual, y objetivo) y su corte
        // con el plano z del nodo: da la Y de mundo exacta.
        ray.set(projected.x, targetNdcY, 0.5).unproject(state.camera);
        dir.copy(ray).sub(state.camera.position);
        if (Math.abs(dir.z) > 1e-6) {
          const t = (obj.position.z - state.camera.position.z) / dir.z;
          obj.position.y = state.camera.position.y + dir.y * t;
        }
      }
    }

    // 2 · Estado: paso de la consulta + foco DOM (crece y se ilumina).
    obj.getWorldPosition(world);
    const near = world.distanceTo(query.pos) < 1.8 ? 1 : 0;
    lit.current += (near - lit.current) * Math.min(1, delta * (near ? 8 : 1.4));
    const focus = useExperience.getState().trajFocus;
    const isFocus = focus === index;
    const dimmed = focus !== null && !isFocus;
    const level = Math.max(lit.current, isFocus ? 1 : 0);
    const dim = dimmed ? 0.3 : 1;
    // Fade de la ventana desde el padre (un solo escritor de opacidad).
    const fade = (obj.parent?.userData['fade'] as number | undefined) ?? 1;

    const coreMat = coreRef.current?.material as THREE.SpriteMaterial | undefined;
    if (coreMat !== undefined) {
      coreMat.userData['selfManaged'] = true;
      coreMat.color.lerpColors(base, litColor, level);
      coreMat.opacity = (CORE_OPACITY + level * 0.3) * dim * fade;
    }
    const haloMat = haloRef.current?.material as THREE.SpriteMaterial | undefined;
    if (haloMat !== undefined) {
      haloMat.userData['selfManaged'] = true;
      haloMat.color.lerpColors(base, litColor, level);
      haloMat.opacity = (HALO_OPACITY + level * 0.3) * dim * fade;
    }
    obj.scale.setScalar(1 + level * 0.35);

    // 3 · Sonda para el test e2e (posición proyectada final).
    projected.copy(world).project(state.camera);
    const probe = (window.__trajectoryProbe ??= []);
    const entryProbe: TrajectoryProbeEntry = {
      x: Math.round((projected.x * 0.5 + 0.5) * size.width),
      y: Math.round((-projected.y * 0.5 + 0.5) * size.height),
    };
    probe[index] = entryProbe;

    // Tamaño constante en px, fijado cada frame (fov + alto del viewport).
    const coreScale = spriteScaleForPx(CORE_PX, fov, size.height);
    const haloScale = spriteScaleForPx(HALO_PX, fov, size.height);
    if (coreRef.current !== null) coreRef.current.scale.set(coreScale, coreScale, 1);
    if (haloRef.current !== null) haloRef.current.scale.set(haloScale, haloScale, 1);
  });

  return (
    <group ref={group} position={position}>
      <sprite ref={coreRef} renderOrder={998}>
        <spriteMaterial
          map={core}
          color={CYAN_HEX}
          transparent
          opacity={CORE_OPACITY}
          depthWrite={false}
          sizeAttenuation={false}
        />
      </sprite>
      <sprite ref={haloRef} renderOrder={997}>
        <spriteMaterial
          map={halo}
          color={CYAN_HEX}
          transparent
          opacity={HALO_OPACITY}
          depthWrite={false}
          sizeAttenuation={false}
        />
      </sprite>
    </group>
  );
}

/**
 * Hilo de luz de la trayectoria: DAM → AePTIC → Máster (los 3 hitos del CV).
 *
 * Los nodos se reparten a lo largo del eje Z (el viaje de la cámara) y se
 * mantienen en la mitad DERECHA del encuadre: el hilo DOM con el detalle vive
 * a la izquierda y no deben cruzarse. Cada Y se corrige contra el rect de su
 * entrada DOM (TRAJECTORY_ENTRY_SELECTOR) cada frame. Solo se ve en la
 * escena 3 (fade). Las posiciones base salen de `layout.ts` y las fechas de
 * las entradas de `facts.json` (vault).
 */
export function Trajectory() {
  const groupRef = useRef<THREE.Group>(null);
  const entries = useRef<HTMLElement[]>([]);
  const { size } = useThree();
  const fit = layoutFit(size.width, size.height);
  useWindowFade(groupRef, 'trajectory');

  // Las entradas DOM existen tras el commit (la capa overlay es hermana).
  useEffect(() => {
    entries.current = Array.from(
      document.querySelectorAll<HTMLElement>(TRAJECTORY_ENTRY_SELECTOR),
    );
  }, []);

  // Coordenadas de MUNDO (la Y base es solo el punto de partida: cada frame
  // se corrige contra el DOM). Sin escala de grupo: z coincide con la consulta.
  const points = useMemo(
    () => TRAJECTORY_NODES.map((_, i) => trajectoryWorld(i, fit)),
    [fit],
  );

  return (
    <group ref={groupRef}>
      <Line points={points} color={CYAN_HEX} lineWidth={1.4} transparent opacity={0.55} />
      {points.map((p, i) => (
        <TrajectoryNode key={i} position={p} index={i} entries={entries} />
      ))}
    </group>
  );
}
