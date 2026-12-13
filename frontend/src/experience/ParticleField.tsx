import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { useWindowFade } from './fade';
import { introProgress } from './intro';
import { pointer } from './pointer';
import { TIERS } from './quality';
import { cloudVertex, cloudFragment } from './shaders/cloud';
import { useExperience } from './store';

const CLUSTER_COUNT = 7;

/** Centros de las constelaciones, a lo largo del recorrido de la cámara.
 *  El clúster 0 vive junto a la consulta de la escena 0 (nace en él). */
const CENTERS: Array<[number, number, number]> = [
  [1.0, -0.6, 8.5],
  [-4.5, 1.2, -0.5],
  [4.5, -0.6, -2.5],
  [-3.5, -1.6, -7.5],
  [3.5, 1.6, -11.5],
  [0, -1.1, -16],
  [0, 0.6, -20.5],
];

function buildCloud(count: number) {
  const positions = new Float32Array(count * 3);
  const aCluster = new Float32Array(count);
  const aActive = new Float32Array(count);
  const aSeed = new Float32Array(count);
  const aDensity = new Float32Array(count);
  // Ruido inicial de la intro: mismo volumen que la parte dispersa.
  const aNoise = new Float32Array(count * 3);

  const tmp = new THREE.Vector3();
  const rnd = Math.random;

  for (let i = 0; i < count; i++) {
    const cluster = Math.floor(rnd() * CLUSTER_COUNT);
    const inCluster = rnd() < 0.68;

    if (inCluster) {
      const spread = 1.2 + rnd() * 1.3;
      tmp
        .set(
          (rnd() + rnd() + rnd() - 1.5) * 0.66 * spread,
          (rnd() + rnd() + rnd() - 1.5) * 0.66 * spread,
          (rnd() + rnd() + rnd() - 1.5) * 0.66 * spread,
        )
        .add(new THREE.Vector3(...CENTERS[cluster]));
    } else {
      tmp.set((rnd() - 0.5) * 24, (rnd() - 0.5) * 13, 15 - rnd() * 42);
    }

    positions[i * 3] = tmp.x;
    positions[i * 3 + 1] = tmp.y;
    positions[i * 3 + 2] = tmp.z;
    aNoise[i * 3] = (rnd() - 0.5) * 24;
    aNoise[i * 3 + 1] = (rnd() - 0.5) * 13;
    aNoise[i * 3 + 2] = 15 - rnd() * 42;
    aCluster[i] = cluster;
    aActive[i] = 0;
    aSeed[i] = rnd();
    // Núcleo del clúster = denso y visible; disperso = fondo tenue.
    aDensity[i] = inCluster ? 1 : 0;
  }

  return { positions, aNoise, aCluster, aActive, aSeed, aDensity };
}

/** Nube de embeddings: `THREE.Points` con material propio (shader).
 *
 *  La geometría se construye UNA vez con el máximo de puntos y el tier decide
 *  cuántos se dibujan (`setDrawRange`): degradar de calidad por FPS bajos no
 *  debe reconstruir la nube (costaba cientos de ms en cada bajada). */
export function ParticleField() {
  const quality = useExperience((state) => state.quality);
  const sources = useExperience((state) => state.sources);
  const dpr = useThree((state) => state.viewport.dpr);
  const pointsRef = useRef<THREE.Points>(null);
  // Objetivo de iluminación (se persigue con fundido; ver useFrame).
  const targetActive = useRef<Float32Array | null>(null);
  const fading = useRef(false);
  // Ventana explícita (ambiente: núcleo [0,1] sin rampa) → fuera del rango
  // el grupo queda `visible = false` igual que el resto de grupos de escena.
  useWindowFade(pointsRef, 'cloud');

  const geometry = useMemo(() => {
    const { positions, aNoise, aCluster, aActive, aSeed, aDensity } = buildCloud(TIERS.high.points);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aNoise', new THREE.BufferAttribute(aNoise, 3));
    geo.setAttribute('aCluster', new THREE.BufferAttribute(aCluster, 1));
    geo.setAttribute('aActive', new THREE.BufferAttribute(aActive, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
    geo.setAttribute('aDensity', new THREE.BufferAttribute(aDensity, 1));
    return geo;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: cloudVertex,
        fragmentShader: cloudFragment,
        uniforms: {
          uTime: { value: 0 },
          uQuality: { value: 1 },
          uPixelRatio: { value: 2 },
          uIntro: { value: 1 },
          // Valores en espacio de salida (setRGB evita la conversión hex sRGB->lineal):
          // dim muy tenue (<1.0) y un cian claro SOLO para el ~5% destacado.
          uColorDim: { value: new THREE.Color().setRGB(0.2, 0.26, 0.4) },
          uColorActive: { value: new THREE.Color().setRGB(0.72, 0.97, 1.0) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  // El tier de calidad ajusta uniforms y puntos visibles SIN reconstruir.
  useEffect(() => {
    geometry.setDrawRange(0, TIERS[quality].points);
    material.uniforms.uQuality.value = quality === 'high' ? 1 : quality === 'medium' ? 0.85 : 0.7;
    material.uniforms.uPixelRatio.value = Math.min(2, dpr);
  }, [geometry, material, quality, dpr]);

  // Sin fugas: la geometría y el material son míos (no declarativos), así que
  // los dispongo al desmontar o al recrearse por cambio de tier.
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state, delta) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;

    // Fundido de las fuentes hacia su objetivo (solo mientras hay cambio:
    // el buffer no se sube al GPU si no toca).
    if (fading.current) {
      const attr = geometry.getAttribute('aActive') as THREE.BufferAttribute | undefined;
      const target = targetActive.current;
      if (attr !== undefined && target !== null) {
        const arr = attr.array as Float32Array;
        const k = Math.min(1, delta * 3);
        let pending = false;
        for (let i = 0; i < arr.length; i++) {
          const goal = target[i] as number;
          const value = (arr[i] as number) + (goal - (arr[i] as number)) * k;
          if (Math.abs(goal - value) > 0.01) {
            pending = true;
            arr[i] = value;
          } else {
            arr[i] = goal;
          }
        }
        attr.needsUpdate = true;
        fading.current = pending;
      } else {
        fading.current = false;
      }
    }
    // Intro (una vez por sesión): ruido → clústeres. Después queda en 1.
    material.uniforms.uIntro.value = introProgress(performance.now());
    // Paralaje sutil con el puntero: la nube reacciona a la mirada (elemento
    // ambiental; no compite con el titular porque es traslación mínima).
    if (pointsRef.current !== null) {
      pointsRef.current.position.x = pointer.x * 0.35;
      pointsRef.current.position.y = pointer.y * 0.25;
    }
  });

  // Ilumina los puntos de las fuentes del turno (M4): hash estable
  // source_key -> índice de punto (el punto y sus dos vecinos). El cambio
  // es un OBJETIVO que se persigue con fundido en el frame: las fuentes se
  // encienden al llegar y se ATENÚAN al terminar la respuesta (Bloque 3),
  // en vez de cortarse de golpe.
  useEffect(() => {
    const attr = geometry.getAttribute('aActive') as THREE.BufferAttribute | undefined;
    if (attr === undefined) return;
    const arr = attr.array as Float32Array;
    if (targetActive.current === null || targetActive.current.length !== arr.length) {
      targetActive.current = new Float32Array(arr.length);
    }
    const target = targetActive.current;
    target.fill(0);
    const n = target.length;
    for (const src of sources) {
      const parsed = Number.parseInt(src.source_key.slice(0, 8), 16);
      if (Number.isNaN(parsed)) continue;
      const idx = ((parsed % n) + n) % n;
      target[idx] = 1;
      target[(idx + 1) % n] = 1;
      target[(idx - 1 + n) % n] = 1;
    }
    fading.current = true;
  }, [sources, geometry]);

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}
