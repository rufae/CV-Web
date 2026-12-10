import { lazy, Suspense, useEffect, useState } from 'react';
import Lenis from 'lenis';

import { pointer } from './pointer';
import { scroll } from './scroll';
import { useExperience } from './store';
import { StaticPoster } from './StaticPoster';
import { NavBar } from './overlay/NavBar';
import { Scenes } from './overlay/Scenes';

const SceneCanvas = lazy(() => import('./SceneCanvas'));

const SCENE_IDS = ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5'];

/**
 * Monta el scroll cinematográfico (Lenis → store.progress), el puntero global y
 * el lienzo 3D (tras el primer pintado). Si no hay WebGL, hay reduced-motion o
 * el usuario pide la versión simple, sirve el mismo contenido en modo estático
 * con un póster SVG (sin canvas, sin Lenis).
 */
export function Experience() {
  const setProgress = useExperience((state) => state.setProgress);
  const setScene = useExperience((state) => state.setScene);
  const simpleMode = useExperience((state) => state.simpleMode);
  const staticMode = useExperience((state) => state.staticMode);
  const setStaticMode = useExperience((state) => state.setStaticMode);
  const [webgl, setWebgl] = useState(false);

  // Escena activa y progreso: se derivan de los CENTROS de cada sección, así
  // el nav, el titular y la cámara cuentan lo mismo que ve el usuario.
  useEffect(() => {
    let centers: number[] = [];
    const measure = () => {
      centers = SCENE_IDS.map((id) => {
        const el = document.getElementById(id);
        if (el === null) return 0;
        const rect = el.getBoundingClientRect();
        return rect.top + window.scrollY + rect.height / 2;
      });
    };
    measure();
    window.addEventListener('resize', measure);

    const onScroll = () => {
      if (centers.length < 2) return;
      const y = window.scrollY + window.innerHeight / 2;
      let i = 0;
      while (i < centers.length - 2 && y > centers[i + 1]) i++;
      const a = centers[i];
      const b = centers[i + 1];
      let f = b > a ? (y - a) / (b - a) : 0;
      f = Math.min(1, Math.max(0, f));
      const u = (i + f) / (centers.length - 1);
      const scene = Math.round(u * (centers.length - 1));
      // Atributo de diagnóstico: los tests de Bloque 8 verifican con él que la
      // escena activa coincide con la sección centrada.
      document.documentElement.dataset['scene'] = String(scene);
      setProgress(u);
      setScene(scene);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll);
    };
  }, [setProgress, setScene]);

  // Detección: WebGL ausente, reduced-motion o versión simple → modo estático.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hasWebgl = false;
    try {
      const probe = document.createElement('canvas');
      hasWebgl = probe.getContext('webgl2') !== null || probe.getContext('webgl') !== null;
    } catch {
      hasWebgl = false;
    }
    const isStatic = simpleMode || reduce || !hasWebgl;
    setStaticMode(isStatic);
    document.documentElement.dataset.mode = isStatic ? 'static' : '3d';
    if (isStatic) {
      setWebgl(false);
      return undefined;
    }

    const lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
    scroll.lenis = lenis;

    // Bucle rAF propio para Lenis (sin gsap: el tiempo de rAF ya es ms).
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    // WebGL en OCIO: el LCP es el título del DOM y el chunk 3D (three.js)
    // no debe competir con la hidratación (scriptEvaluation ~4,3 s si carga
    // a los 150 ms). requestIdleCallback lo pospone hasta que el hilo esté
    // libre; timeout por si nunca llega el ocio.
    let cancelled = false;
    const loadWebgl = () => {
      if (!cancelled) setWebgl(true);
    };
    const hasIdle = typeof window.requestIdleCallback === 'function';
    const id: number = hasIdle
      ? window.requestIdleCallback(loadWebgl, { timeout: 4000 })
      : window.setTimeout(loadWebgl, 1200);

    return () => {
      cancelled = true;
      if (hasIdle) {
        window.cancelIdleCallback(id);
      } else {
        window.clearTimeout(id);
      }
      window.removeEventListener('pointermove', onPointer);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      scroll.lenis = null;
    };
  }, [simpleMode, setStaticMode, setProgress, setScene]);

  return (
    <>
      {staticMode && <StaticPoster />}
      <div aria-hidden="true" className="fixed inset-0 z-0">
        {webgl && !staticMode && (
          <Suspense fallback={null}>
            <SceneCanvas />
          </Suspense>
        )}
      </div>
      <NavBar />
      <Scenes />
    </>
  );
}
