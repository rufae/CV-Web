import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

import { CameraRig } from './CameraRig';
import { ParticleField } from './ParticleField';
import { TIERS } from './quality';
import { useExperience } from './store';

/**
 * Lienzo 3D (se carga por `import()` tras el primer pintado). Fijo a pantalla
 * completa, detrás del DOM. La cámara la mueve el scroll (store.progress).
 */
export default function SceneCanvas() {
  const quality = useExperience((state) => state.quality);
  const setQuality = useExperience((state) => state.setQuality);
  const tier = TIERS[quality];

  return (
    <Canvas
      dpr={tier.dpr}
      camera={{ fov: 55, near: 0.1, far: 80, position: [0, 0, 15] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: true }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      <PerformanceMonitor
        onDecline={() => {
          // Baja de tier si el render cae de ~45 fps de forma sostenida.
          const current = useExperience.getState().quality;
          if (current === 'high') setQuality('medium');
          else if (current === 'medium') setQuality('low');
        }}
      >
        <CameraRig />
        <ParticleField />
        {tier.post && (
          <EffectComposer>
            <Bloom
              intensity={0.7}
              luminanceThreshold={0.2}
              luminanceSmoothing={0.3}
              mipmapBlur
            />
            <Vignette offset={0.15} darkness={0.78} />
          </EffectComposer>
        )}
        <Preload all />
      </PerformanceMonitor>
    </Canvas>
  );
}
