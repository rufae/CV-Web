import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

import { useI18n } from '@/shared/lib/i18n';

import { CameraRig } from './CameraRig';
import { startIntro } from './intro';
import { Converge } from './Converge';
import { ParticleField } from './ParticleField';
import { Pipeline } from './Pipeline';
import { Query } from './Query';
import { TIERS, nextTierDown } from './quality';
import { useAdaptiveResolution } from './resolution';
import { useExperience } from './store';
import { Trajectory } from './Trajectory';

/** HUD de rendimiento: chunk aparte, solo se pide con `?perf=1`. */
const PerfHUD = lazy(() => import('./perf/Hud'));

/**
 * Aplica la escalera de DPR dentro del Canvas (donde vive el bucle de
 * render). Es un componente porque `useFrame` necesita el contexto de r3f.
 */
function AdaptiveResolution({
  current,
  max,
  onChange,
}: {
  current: number;
  max: number;
  onChange: (dpr: number) => void;
}) {
  useAdaptiveResolution(current, max, onChange);
  return null;
}

/** Flags de aislamiento por URL:
 *  · `?bloom=1` activa el postprocesado (APAGADO por defecto: cuesta ~600 ms
 *    de hilo principal y baja Lighthouse de 92 a 72).
 *  · `?points=0` quita la nube de puntos.
 *  · `?query=0` quita la consulta (para el A/B de tiempos de fotograma). */
function param(name: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

const BG = '#05070D';

/** FPS mínimo aceptable: por debajo, PerformanceMonitor degrada de tier. */
const MIN_FPS = 45;

/**
 * Lienzo 3D (carga por `import()` tras el primer pintado). Fondo opaco propio:
 * no depende del DOM. La cámara la mueve el scroll (store.progress).
 *
 * Robustez: render en pausa con la pestaña oculta; si se pierde el contexto
 * WebGL se intenta restaurar y, si no vuelve, cae a modo estático (póster)
 * sin romper la página.
 */
export default function SceneCanvas() {
  const { t } = useI18n();
  const quality = useExperience((state) => state.quality);
  const setQuality = useExperience((state) => state.setQuality);
  const setStaticMode = useExperience((state) => state.setStaticMode);
  const tier = TIERS[quality];
  const post = tier.post && param('bloom') === '1';
  const showPoints = param('points') !== '0';
  const showQuery = param('query') !== '0';
  const showHud = param('perf') === '1';
  // Resolución dinámica: el DPR efectivo es el del tier LIMITADO por la
  // escalera (2 → 1,5 → 1 → 0,75) que decide el p95 del fotograma.
  const [dynamicDpr, setDynamicDpr] = useState(2);
  const effectiveDpr = Math.min(tier.dpr, dynamicDpr);

  // Render en pausa cuando la pestaña está oculta: cero GPU sin audiencia.
  const [visible, setVisible] = useState(true);
  const mountedAt = useRef(Date.now());
  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  // Intro de apertura: una vez por sesión, saltable (≤ 2,5 s).
  useEffect(() => startIntro(), []);

  const labels = {
    retrieval: t.aiLab.pipelineNodes.retrieval,
    guards: t.aiLab.pipelineNodes.guards,
    router: t.aiLab.pipelineNodes.router,
    response: t.aiLab.pipelineNodes.response,
    gpu: t.aiLab.nodeNames.tower,
    dell: t.aiLab.nodeNames.dell,
  };

  return (
    <Canvas
      dpr={effectiveDpr}
      frameloop={visible ? 'always' : 'never'}
      camera={{ fov: 55, near: 0.1, far: 80, position: [0, 0, 15] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        let restored = false;
        canvas.addEventListener('webglcontextlost', (event) => {
          event.preventDefault(); // permite que el navegador restaure
          window.setTimeout(() => {
            if (!restored) {
              // Sin contexto no hay experiencia 3D: el póster sirve el mismo
              // contenido y la página sigue viva.
              document.documentElement.dataset.mode = 'static';
              setStaticMode(true);
            }
          }, 3000);
        });
        canvas.addEventListener('webglcontextrestored', () => {
          restored = true;
        });
      }}
    >
      {/* Fondo opaco #05070D: el canvas no hereda el color del DOM. */}
      <color attach="background" args={[BG]} />

      <PerformanceMonitor
        bounds={() => [MIN_FPS, 58]}
        onDecline={() => {
          // Los primeros segundos son ruidosos (carga de shaders, compilación):
          // degradar ahí confunde más de lo que ayuda.
          if (Date.now() - mountedAt.current < 5000) return;
          const down = nextTierDown(useExperience.getState().quality);
          if (down !== null) setQuality(down);
        }}
      >
        <AdaptiveResolution current={effectiveDpr} max={tier.dpr} onChange={setDynamicDpr} />
        {showHud && (
          <Suspense fallback={null}>
            <PerfHUD />
          </Suspense>
        )}
        <CameraRig />
        {showQuery && <Query />}
        {showPoints && <ParticleField />}
        <Pipeline labels={labels} />
        <Trajectory />
        <Converge />
        {post && (
          <EffectComposer>
            {/* Umbral alto + intensidad baja: solo lo realmente brillante florece. */}
            <Bloom
              intensity={0.35}
              luminanceThreshold={0.9}
              luminanceSmoothing={0.2}
              mipmapBlur
            />
            <Vignette offset={0.2} darkness={0.7} />
          </EffectComposer>
        )}
        <Preload all />
      </PerformanceMonitor>
    </Canvas>
  );
}
