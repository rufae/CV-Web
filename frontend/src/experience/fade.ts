import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import * as THREE from 'three';

import { useExperience } from './store';
import { GROUP_WINDOWS, type GroupName, windowFade } from './visibility';

/** Scratch reutilizados (un solo escritor por frame: el hook es único por grupo). */
const scratchVec = new THREE.Vector3();
const scratchScale = new THREE.Vector3();
/** Atributos de vértice a proyectar. OJO: `LineSegmentsGeometry` (los
 *  `Line2` de drei) incluye un `position` de RESPALDO con datos basura
 *  ([-1,2,0]…[1,-1,0]) que no es la línea: si hay `instanceStart` solo se
 *  leen los atributos instanciados. */
const VERTEX_ATTRS = ['position', 'instanceStart', 'instanceEnd'];
/** El rect proyectado se recalcula como mucho 10 veces/s (cuesta un
 *  traverse). Se mide por RELOJ, no por contador de frames: con varios
 *  grupos el contador global reparte residuos fijos y algunos hooks nunca
 *  volvían a calcularlo (medido: n=1 eterno). */
const RECT_INTERVAL_S = 0.1;

/**
 * Rect en pantalla de lo SALIENTE del grupo: vértices de líneas/haces y el
 * quad de cada sprite (nunca los cúmulos de puntos: la nube ambiente y la
 * convergencia son volumen alrededor de la cámara y su bbox cubriría la
 * pantalla entera — se gobiernan por su tamaño proyectado clampado y por el
 * presupuesto de luminancia < 0,12).
 *
 * Se proyectan los VÉRTICES, no la caja envolvente: una línea es recta tras
 * proyectar (sus extremos bastan), mientras que la AABB de un hilo diagonal
 * incluye esquinas vacías que no existe en pantalla (medido: 1435 px de
 * ancho fantasma frente a los 909 reales).
 *
 * Conservador: si algún vértice queda tras la cámara, la geometría envuelve
 * el encuadre y se devuelve pantalla completa (mejor un falso positivo que
 * dejar cruzar texto sin avisar).
 */
function projectSalient(
  group: THREE.Object3D,
  camera: THREE.Camera,
  width: number,
  height: number,
): { x: number; y: number; w: number; h: number } | null {
  group.updateWorldMatrix(true, true);
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;
  // px CSS por unidad de escala de mundo con sizeAttenuation: false
  // (inversa exacta de spriteScaleForPx).
  const pxPerUnit = height / (2 * Math.tan((fov * Math.PI) / 360));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let any = false;
  let behind = false;

  const add = (sx: number, sy: number): void => {
    if (sx < minX) minX = sx;
    if (sy < minY) minY = sy;
    if (sx > maxX) maxX = sx;
    if (sy > maxY) maxY = sy;
    any = true;
  };

  const visit = (obj: THREE.Object3D): void => {
    if ((obj as THREE.Points).isPoints === true) return;
    if ((obj as THREE.Sprite).isSprite === true) {
      // Billboard: su quad mira a la cámara, así que se calcula el rect a
      // partir del centro proyectado y la escala de mundo (no proyectando
      // las esquinas del quad local, que girarían con la cámara).
      obj.getWorldPosition(scratchVec).project(camera);
      if (scratchVec.z > 1) {
        behind = true;
        return;
      }
      obj.getWorldScale(scratchScale);
      const cx = (scratchVec.x * 0.5 + 0.5) * width;
      const cy = (-scratchVec.y * 0.5 + 0.5) * height;
      const hw = Math.abs(scratchScale.x) * pxPerUnit;
      const hh = Math.abs(scratchScale.y) * pxPerUnit;
      add(cx - hw, cy - hh);
      add(cx + hw, cy + hh);
      return;
    }
    const geometry = (obj as THREE.Mesh).geometry;
    if (geometry !== undefined) {
      const instanced = geometry.getAttribute('instanceStart') !== undefined;
      const attrs = instanced ? ['instanceStart', 'instanceEnd'] : VERTEX_ATTRS;
      for (const name of attrs) {
        const attr = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
        if (attr === undefined) continue;
        for (let i = 0; i < attr.count; i++) {
          scratchVec.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld);
          scratchVec.project(camera);
          if (scratchVec.z > 1) {
            behind = true;
            continue;
          }
          add((scratchVec.x * 0.5 + 0.5) * width, (-scratchVec.y * 0.5 + 0.5) * height);
        }
      }
    }
    for (const child of obj.children) visit(child);
  };
  visit(group);

  if (behind) return { x: 0, y: 0, w: width, h: height };
  if (!any) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/**
 * Ventana de visibilidad por escena: el grupo entra y sale con fade de
 * opacidad (sin desmontar, sin teletransportes) y queda `visible = false`
 * fuera de ella.
 *
 * El fade sale de `windowFade(progress)` —puro, sin integración en el tiempo—
 * así que un barrido de progreso reproduce exactamente lo que ve el usuario.
 *
 * `onFade` propaga el fade a capas DOM ancladas (etiquetas del pipeline).
 *
 * Un solo escritor por material: los hijos que calculan SU opacidad (nodos
 * del pipeline/trayectoria) marcan `material.userData.selfManaged = true` y
 * aquí se les respeta; el resto (haces, líneas, sprites fijos) lo lleva este
 * hook multiplicando por el fade.
 */
export function useWindowFade(
  ref: RefObject<THREE.Object3D | null>,
  name: GroupName,
  onFade?: (fade: number) => void,
): void {
  const win = GROUP_WINDOWS[name];
  const scene = win.scene;
  const lastRectAt = useRef(-Infinity);

  useFrame((state) => {
    const group = ref.current;
    if (group === null) return;

    const progress = useExperience.getState().progress;
    const fade = windowFade(progress, win);
    const previous = (group.userData['fade'] as number | undefined) ?? -1;
    group.userData['fade'] = fade;
    group.visible = fade > 0;

    if (fade !== previous) {
      group.traverse((obj) => {
        const material = (obj as THREE.Mesh).material as THREE.Material | undefined;
        if (material === undefined || !('opacity' in material)) return;
        if (material.userData['selfManaged'] === true) return;
        if (material.userData['baseOpacity'] === undefined) {
          material.userData['baseOpacity'] = material.opacity;
          material.transparent = true;
        }
        material.opacity = (material.userData['baseOpacity'] as number) * fade;
      });
    }

    onFade?.(fade);

    // Sonda para los tests e2e: fade + rect proyectado (sin coste por frame:
    // el rect se recalcula 1 de cada 6 frames y solo con fade > 0).
    const probe = (window.__visibilityProbe ??= {});
    const needsRect = scene !== null;
    const previousProbe = probe[name];
    const stale = previousProbe === undefined || previousProbe.rect === null;
    const now = state.clock.elapsedTime;
    const shouldCompute =
      needsRect && fade > 0 && (stale || now - lastRectAt.current >= RECT_INTERVAL_S);
    if (shouldCompute) lastRectAt.current = now;
    const rect = shouldCompute
      ? projectSalient(group, state.camera, state.size.width, state.size.height)
      : (previousProbe?.rect ?? null);
    probe[name] = {
      fade: Math.round(fade * 1000) / 1000,
      rect: fade > 0 ? rect : null,
      scene,
    };
  });
}
