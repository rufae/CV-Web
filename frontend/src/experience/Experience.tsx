import { lazy, Suspense, useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { pointer } from './pointer';
import { scroll } from './scroll';
import { useExperience, sceneFromProgress } from './store';
import { NavBar } from './overlay/NavBar';
import { Scenes } from './overlay/Scenes';

gsap.registerPlugin(ScrollTrigger);

const SceneCanvas = lazy(() => import('./SceneCanvas'));

/**
 * Monta el scroll cinematográfico (Lenis → store.progress), el puntero global y
 * el lienzo 3D (cargado tras el primer pintado). El DOM (Scenes) define la
 * altura y el contenido; el canvas vive fijo detrás.
 */
export function Experience() {
  const setProgress = useExperience((state) => state.setProgress);
  const setScene = useExperience((state) => state.setScene);
  const [webgl, setWebgl] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      return undefined;
    }

    const lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
    scroll.lenis = lenis;

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      setProgress(p);
      setScene(sceneFromProgress(p));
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
      window.removeEventListener('pointermove', onPointer);
      gsap.ticker.remove(raf);
      lenis.destroy();
      scroll.lenis = null;
    };
  }, [setProgress, setScene]);

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-0">
        {webgl && (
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
