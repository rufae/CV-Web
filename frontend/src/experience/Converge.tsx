import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { CONVERGE_POS } from './layout';
import { spriteScaleForPx } from './query-overlap';
import { nodeHaloTexture, queryCoreTexture, queryHaloTexture } from './sprites';
import { useExperience } from './store';

const COUNT = 90;
const CYAN = '#38bdf8';
/** Destello de la señal: núcleo y halo en px CSS (constantes). */
const SIGNAL_CORE_PX = 12;
const SIGNAL_HALO_PX = 40;
/** La nube se tensa alrededor de la señal durante la ÚLTIMA transición
 *  (0,90 → 1,00): la ventana de visibilidad de `visibility.ts` arranca en
 *  0,90, así que animar desde 0,72 solo servía para que el grupo estuviera
 *  moviéndose (invisible) durante toda la escena 4. */
const CONVERGE_FROM = 0.9;
const CONVERGE_SPAN = 0.1;
/** Tamaño de partícula en px CSS: CONSTANTE (`sizeAttenuation: false`).
 *  Con atenuación, una partícula a 1 de la cámara medía ~100 px y barría el
 *  formulario de la escena 5; three multiplica `size` por el pixelRatio, así
 *  que el valor ya es CSS px. */
const POINT_PX = 4;

/** Los puntos convergen hacia una señal central al llegar a la escena 5.
 *  Solo se ve en su ventana (fade): la señal no asoma en otras escenas. */
export function Converge() {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const { size, camera } = useThree();
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;
  useWindowFade(groupRef, 'converge');

  const { geometry, base } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const base = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      // Esfera dispersa alrededor del punto de convergencia.
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 3.5 + Math.random() * 2.5;
      const x = Math.sin(phi) * Math.cos(theta) * r;
      const y = Math.sin(phi) * Math.sin(theta) * r;
      const z = Math.cos(phi) * r;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, base };
  }, []);

  // Sin fugas: la geometría es creada a mano; se dispone al desmontar.
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Material propio para fijar el tamaño en px (ver POINT_PX) y poder
  // disponerlo al desmontar.
  const pointsMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: POINT_PX,
        color: CYAN,
        map: nodeHaloTexture(),
        transparent: true,
        opacity: 0.7,
        sizeAttenuation: false,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => pointsMaterial.dispose(), [pointsMaterial]);

  useFrame(() => {
    const progress = useExperience.getState().progress;
    // 0 al entrar en la ventana (disperso) → 1 en la escena 5 (nube tensa
    // alrededor de la señal; nunca colapsa a un punto para seguir leyéndose
    // como cúmulo).
    const t = Math.min(1, Math.max(0, (progress - CONVERGE_FROM) / CONVERGE_SPAN));
    const ease = t * t * (3 - 2 * t);
    const factor = 0.22 + 0.78 * (1 - ease);
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3;
      arr[j] = base[j] * factor;
      arr[j + 1] = base[j + 1] * factor;
      arr[j + 2] = base[j + 2] * factor;
    }
    attr.needsUpdate = true;
    if (groupRef.current) groupRef.current.rotation.y = progress * 0.6;

    // Señal: sprites billboard de tamaño CONSTANTE (nunca un disco que crece
    // con la distancia). El fade de la ventana gestiona su opacidad.
    const coreScale = spriteScaleForPx(SIGNAL_CORE_PX, fov, size.height);
    const haloScale = spriteScaleForPx(SIGNAL_HALO_PX, fov, size.height);
    if (coreRef.current !== null) coreRef.current.scale.set(coreScale, coreScale, 1);
    if (haloRef.current !== null) haloRef.current.scale.set(haloScale, haloScale, 1);
  });

  return (
    <group ref={groupRef} position={CONVERGE_POS}>
      {/* Nube de puntos que converge: mismo halo circular que la nube y
          tamaño en px constante (nunca crece al acercarse a la cámara). */}
      <points geometry={geometry} material={pointsMaterial} />
      {/* Señal central: destello nítido con degradado (no una bola sólida). */}
      <sprite ref={haloRef} renderOrder={998}>
        <spriteMaterial
          map={queryHaloTexture()}
          color={CYAN}
          transparent
          opacity={0.55}
          depthWrite={false}
          depthTest={false}
          sizeAttenuation={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite ref={coreRef} renderOrder={999}>
        <spriteMaterial
          map={queryCoreTexture()}
          color="#e2f4ff"
          transparent
          opacity={0.95}
          depthWrite={false}
          depthTest={false}
          sizeAttenuation={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}
