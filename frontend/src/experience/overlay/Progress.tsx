import { useEffect, useRef } from 'react';

import { useI18n } from '@/shared/lib/i18n';

import { scrollToId } from '../scroll';
import { useExperience } from '../store';

const MARKERS = [
  { id: 'scene-0', index: 0 },
  { id: 'scene-1', index: 1 },
  { id: 'scene-2', index: 2 },
  { id: 'scene-3', index: 3 },
  { id: 'scene-4', index: 4 },
  { id: 'scene-5', index: 5 },
] as const;

/**
 * Indicador de progreso (2 px, borde superior) + marcadores de escena
 * clicables en desktop. Ambos leen la MISMA escena activa que la cámara:
 * `aria-current` marca dónde estás; cada marcador es un enlace real.
 */
export function Progress() {
  const { t } = useI18n();
  const scene = useExperience((state) => state.scene);
  const barRef = useRef<HTMLDivElement>(null);

  // La barra es DOM puro: se actualiza con una suscripción transitoria al
  // store, escribiendo la variable por ref. Si se suscribiera con un
  // selector, CADA fotograma de scroll re-renderizaría este árbol (Bloque 2).
  const lastProgress = useRef(-1);
  useEffect(
    () =>
      useExperience.subscribe((state) => {
        const el = barRef.current;
        const value = Math.min(1, Math.max(0, state.progress));
        if (el === null || value === lastProgress.current) return;
        lastProgress.current = value;
        el.style.transform = `scaleX(${value})`;
      }),
    [],
  );

  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-50 h-[2px] bg-border/30">
        <div
          ref={barRef}
          className="h-full origin-left bg-accent-strong"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <nav aria-label={t.journey.scenesLabel} className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <ul className="flex flex-col">
          {MARKERS.map((marker) => (
            <li key={marker.id}>
              <a
                href={`#${marker.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToId(marker.id);
                }}
                aria-current={scene === marker.index ? 'true' : undefined}
                aria-label={t.journey.sceneNames[marker.index]}
                className="group flex size-11 items-center justify-center rounded-full transition-colors hover:bg-surface/40"
              >
                <span
                  aria-hidden="true"
                  className={
                    scene === marker.index
                      ? 'h-2 w-2 rounded-full bg-accent-strong transition-transform duration-150'
                      : 'h-2 w-2 rounded-full border border-muted-foreground/60 transition-transform duration-150 group-hover:scale-125'
                  }
                />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
