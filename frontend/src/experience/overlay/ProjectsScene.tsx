import { useState } from 'react';

import type { CaseStudy } from '@/content/dictionary';
import { useI18n } from '@/shared/lib/i18n';

import { DetailPanel } from './DetailPanel';
import { Reveal, SceneSection } from './SceneSection';

/**
 * Vértices de la constelación en % de la banda: ÚNICA fuente de coordenadas.
 * De aquí salen las líneas del hilo (SVG) y la posición de los marcadores
 * (botones). El punto visible se centra EXACTAMENTE en el vértice (regla
 * `translate(-50%, -22px)` con anillo de 44 px), así marcador y vértice nunca
 * se desalinean (antes el botón se centraba pero el punto iba arriba: ~40 px
 * de desfase). El test e2e lo verifica a 4 tamaños (< 4 px).
 */
const VERTICES: Array<{ x: number; y: number }> = [
  { x: 18, y: 70 },
  { x: 37, y: 22 },
  { x: 50, y: 45 },
  { x: 63, y: 66 },
  { x: 82, y: 26 },
];

const EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 3],
  [1, 4],
];

/** Escena 1 · Proyectos: constelación con nombre SIEMPRE visible.
 *  El nombre es el título del proyecto; el tipo va debajo, en mono pequeña.
 *  Clic o Enter abre el panel con el caso de estudio. */
export function ProjectsScene() {
  const { t } = useI18n();
  const [active, setActive] = useState<CaseStudy | null>(null);
  const items = t.projects.items;

  return (
    <SceneSection id="scene-1" className="flex min-h-[110vh] flex-col justify-start pb-28 pt-32 md:justify-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto flex min-h-[78vh] max-w-[1200px] flex-col">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">01</p>
            <h2 className="t-h2 font-bold text-foreground">{t.journey.scene1.title}</h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">{t.journey.scene1.lead}</p>
          </Reveal>

          {/* Banda de la constelación: ocupa el espacio libre y la centra. */}
          <Reveal order={1} className="relative mt-8 flex-1">
            <div
              className="const-band"
              data-vertices={JSON.stringify(VERTICES.map((v) => [v.x, v.y]))}
            >
              {/* Hilo de la constelación (decorativo) desde los MISMOS vértices */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 h-full w-full"
              >
                {EDGES.map(([a, b], i) => (
                  <line
                    key={i}
                    x1={`${VERTICES[a].x}%`}
                    y1={`${VERTICES[a].y}%`}
                    x2={`${VERTICES[b].x}%`}
                    y2={`${VERTICES[b].y}%`}
                    stroke="hsl(var(--border))"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>

              {items.map((item, i) => {
                const vertex = VERTICES[i];
                if (vertex === undefined) return null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActive(item)}
                    aria-label={`${item.title} — ${item.type}`}
                    className={`const-node const-node-${i} group w-36 sm:w-44`}
                    style={{ left: `${vertex.x}%`, top: `${vertex.y}%` }}
                  >
                    {/* Anillo de 48 px: target táctil y tamaño de nodo ✓ */}
                    <span
                      aria-hidden="true"
                      className="node-ring flex h-12 w-12 items-center justify-center rounded-full border border-accent/50 bg-accent/10 transition-transform duration-150 group-hover:scale-110 group-focus-visible:scale-110"
                    >
                      <span className="h-3 w-3 rounded-full bg-accent-strong" />
                    </span>
                    <span className="mt-2 text-center text-lg font-semibold leading-snug text-foreground">
                      {item.short}
                    </span>
                    <span className="mono-label mt-0.5 text-center text-muted-foreground">{item.type}</span>
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>
      </div>

      <DetailPanel item={active} onClose={() => setActive(null)} />
    </SceneSection>
  );
}
