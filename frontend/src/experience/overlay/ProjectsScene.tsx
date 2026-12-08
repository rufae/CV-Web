import { useState } from 'react';

import type { CaseStudy } from '@/content/dictionary';
import { useI18n } from '@/shared/lib/i18n';

import { DetailPanel } from './DetailPanel';

/** Escena 1 · Proyectos: cuatro constelaciones; clic abre el panel de detalle. */
export function ProjectsScene() {
  const { t } = useI18n();
  const [active, setActive] = useState<CaseStudy | null>(null);
  const items = t.projects.items;

  return (
    <section id="scene-1" className="relative flex min-h-[110vh] items-center">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <div className="text-scrim">
            <p className="eyebrow mb-4">01</p>
            <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {t.journey.scene1.title}
            </h2>
            <p className="mt-4 max-w-[42ch] font-mono text-sm leading-relaxed text-muted-foreground">
              {t.journey.scene1.lead}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item)}
                className="group rounded-xl border border-border bg-surface/40 p-6 text-left transition-colors hover:border-accent/50 hover:bg-surface/70"
              >
                <span className="eyebrow">{item.type}</span>
                <h3 className="mt-3 text-2xl font-bold leading-tight tracking-[-0.01em] text-foreground">
                  {item.title}
                </h3>
                <span
                  aria-hidden="true"
                  className="mt-4 inline-block font-mono text-xs text-accent-strong opacity-0 transition-opacity group-hover:opacity-100"
                >
                  →
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <DetailPanel item={active} onClose={() => setActive(null)} />
    </section>
  );
}
