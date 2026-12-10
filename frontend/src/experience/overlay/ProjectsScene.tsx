import { useState } from 'react';

import type { CaseStudy } from '@/content/dictionary';
import { useI18n } from '@/shared/lib/i18n';

import { DetailPanel } from './DetailPanel';
import { Reveal, SceneSection } from './SceneSection';

/** Escena 1 · Proyectos: constelación de 4 nodos unidos por un hilo tenue.
 *  El nombre aparece AL ACERCARSE (hover/focar); el detalle, en el panel.
 *  Cada nodo es un botón con nombre accesible completo (nunca solo hover). */
export function ProjectsScene() {
  const { t } = useI18n();
  const [active, setActive] = useState<CaseStudy | null>(null);
  const items = t.projects.items;

  return (
    <SceneSection id="scene-1">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">01</p>
            <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {t.journey.scene1.title}
            </h2>
            <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted-foreground">
              {t.journey.scene1.lead}
            </p>
          </Reveal>

          <Reveal order={1} className="mt-10">
            <div className="const-band">
              {/* Hilo de la constelación (decorativo) */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 hidden h-full w-full sm:block"
              >
                {[
                  ['14%', '62%', '38%', '24%'],
                  ['38%', '24%', '63%', '60%'],
                  ['63%', '60%', '88%', '28%'],
                  ['14%', '62%', '63%', '60%'],
                ].map(([x1, y1, x2, y2], i) => (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="hsl(var(--border))"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>

              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(item)}
                  aria-label={`${item.title} — ${item.type}`}
                  className={`const-node const-node-${i} group flex w-32 flex-col items-center text-center sm:w-36`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-full border border-accent/60 bg-accent/20 transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125"
                  />
                  <span className="mono-label mt-2 text-muted-foreground">{item.type}</span>
                  <span className="mt-1 text-sm font-semibold leading-snug text-foreground opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 translate-y-1">
                    {item.title}
                  </span>
                </button>
              ))}
            </div>
          </Reveal>
        </div>
      </div>

      <DetailPanel item={active} onClose={() => setActive(null)} />
    </SceneSection>
  );
}
