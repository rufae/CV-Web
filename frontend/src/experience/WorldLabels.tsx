import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';

export interface WorldLabelSpec {
  /** Posición local dentro del grupo padre (p. ej. del pipeline). */
  position: [number, number, number];
  text: string;
  active?: boolean;
}

/**
 * Etiquetas DOM ancladas a posiciones 3D, sin `drei/Html`.
 *
 * Se dibujan como texto real (12 px, mono) en una capa sobre el canvas: son
 * decorativas (el canvas es aria-hidden y el equivalente accesible vive en el
 * DOM de la escena). Una sola capa y una escritura de transform por etiqueta y
 * frame: sin createRoot por etiqueta (drei/Html perdía los hijos de la primera).
 */
export function WorldLabels({
  specs,
  parent,
  className = 'world-labels',
}: {
  specs: WorldLabelSpec[];
  /** Grupo 3D padre cuya matriz de mundo se aplica a las posiciones locales. */
  parent: RefObject<THREE.Group | null>;
  className?: string;
}) {
  const { camera, gl, size } = useThree();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const itemsRef = useRef<Array<{ el: HTMLDivElement; local: THREE.Vector3 }>>([]);
  const world = useRef(new THREE.Vector3());
  const ndc = useRef(new THREE.Vector3());

  // Capa DOM única, hermana del canvas (igual que hacía drei/Html).
  useLayoutEffect(() => {
    const layer = document.createElement('div');
    layer.className = className;
    layer.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;pointer-events:none;';
    gl.domElement.parentElement?.appendChild(layer);
    layerRef.current = layer;
    return () => {
      layer.remove();
      layerRef.current = null;
    };
  }, [className, gl]);

  // Construye las etiquetas (solo si cambian los textos/posiciones).
  const signature = specs.map((s) => `${s.text}@${s.position.join(',')}`).join('|');
  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (layer === null) return;
    layer.textContent = '';
    itemsRef.current = specs.map((spec) => {
      const el = document.createElement('div');
      el.className = 'world-label';
      el.style.cssText = 'position:absolute;top:0;left:0;will-change:transform;';
      const span = document.createElement('span');
      span.className = 'whitespace-nowrap font-mono text-xs';
      span.style.color = spec.active === true ? '#7dd3fc' : '#94a3b8';
      span.style.letterSpacing = '0.04em';
      span.textContent = spec.text;
      el.appendChild(span);
      layer.appendChild(el);
      return { el, local: new THREE.Vector3(...spec.position) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Posición por frame: mundo → NDC → píxeles (centrado en el punto).
  useFrame(() => {
    const layer = layerRef.current;
    const group = parent.current;
    if (layer === null || group === null) return;
    for (const item of itemsRef.current) {
      world.current.copy(item.local);
      group.localToWorld(world.current);
      ndc.current.copy(world.current).project(camera);
      const x = (ndc.current.x * 0.5 + 0.5) * size.width;
      const y = (-ndc.current.y * 0.5 + 0.5) * size.height;
      const behind = ndc.current.z > 1;
      item.el.style.display = behind ? 'none' : 'block';
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  });

  return null;
}
