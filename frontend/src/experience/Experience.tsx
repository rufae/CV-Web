import { lazy, Suspense, useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { pointer } from './pointer';
import { scroll } from './scroll';
import { useExperience } from './store';
import { StaticPoster } from './StaticPoster';
import { NavBar } from './overlay/NavBar';
import { Scenes } from './overlay/Scenes';

gsap.registerPlugin(ScrollTrigger);

const SceneCanvas = lazy(() => import('./SceneCanvas'));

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

    // Centros de cada sección (scroll absoluto). El progreso se deriva de aquí
    // para que la cámara y el titular de la escena coincidan SIEMPRE.
    const ids = ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5'];
    let centers: number[] = [];
    const measure = () => {
      centers = ids.map((id) => {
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
      setProgress(u);
      setScene(Math.round(u * (centers.length - 1)));
    };
    lenis.on('scroll', onScroll);

    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    // WebGL después del primer pintado: el LCP es el título del DOM.
    const id = window.setTimeout(() => setWebgl(true), 150);

    return () => {
      window.clearTimeout(id);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onPointer);
      gsap.ticker.remove(raf);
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
