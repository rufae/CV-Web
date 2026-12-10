import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

import { useI18n } from '@/shared/lib/i18n';

import { CameraRig } from './CameraRig';
import { Converge } from './Converge';
import { ParticleField } from './ParticleField';
import { Pipeline } from './Pipeline';
import { TIERS } from './quality';
import { useExperience } from './store';
import { Trajectory } from './Trajectory';

/** Flags de aislamiento por URL:
 *  · `?bloom=1` activa el postprocesado (APAGADO por defecto: cuesta ~600 ms
 *    de hilo principal y baja Lighthouse de 92 a 72).
 *  · `?points=0` quita la nube de puntos. */
function param(name: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

const BG = '#05070D';

/**
 * Lienzo 3D (carga por `import()` tras el primer pintado). Fondo opaco propio:
 * no depende del DOM. La cámara la mueve el scroll (store.progress).
 */
export default function SceneCanvas() {
  const { t } = useI18n();
  const quality = useExperience((state) => state.quality);
  const setQuality = useExperience((state) => state.setQuality);
  const tier = TIERS[quality];
  const post = tier.post && param('bloom') === '1';
  const showPoints = param('points') !== '0';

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
      dpr={tier.dpr}
      camera={{ fov: 55, near: 0.1, far: 80, position: [0, 0, 15] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {/* Fondo opaco #05070D: el canvas no hereda el color del DOM. */}
      <color attach="background" args={[BG]} />

      <PerformanceMonitor
        onDecline={() => {
          const current = useExperience.getState().quality;
          if (current === 'high') setQuality('medium');
          else if (current === 'medium') setQuality('low');
        }}
      >
        <CameraRig />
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
