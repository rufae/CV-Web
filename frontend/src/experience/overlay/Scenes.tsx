import { useI18n } from '@/shared/lib/i18n';

import { useExperience } from '../store';

/**
 * El DOM semántico que define la altura de scroll y el contenido real
 * (SEO + accesibilidad). Un titular + una línea por escena; el detalle va en
 * paneles (M1+). El lienzo 3D vive detrás.
 */
export function Scenes() {
  const { t } = useI18n();
  const setChatOpen = useExperience((state) => state.setChatOpen);

  const sections = [
    { id: 'scene-1', c: t.journey.scene1 },
    { id: 'scene-2', c: t.journey.scene2 },
    { id: 'scene-3', c: t.journey.scene3 },
    { id: 'scene-4', c: t.journey.scene4 },
    { id: 'scene-5', c: t.journey.scene5 },
  ];

  return (
    <main id="main" className="relative z-10">
      {/* 0 · Arranque */}
      <section id="scene-0" className="flex h-screen items-center justify-center">
        <div className="px-6 text-center">
          <p className="eyebrow mb-5">Sevilla · Software &amp; AI</p>
          <h1 className="text-[clamp(2.75rem,1.5rem+6vw,6rem)] font-bold leading-none tracking-[-0.03em] text-foreground">
            {t.journey.scene0.title}
          </h1>
          <p className="mt-5 font-mono text-sm text-muted-foreground">
            {t.journey.scene0.lead}
          </p>
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="mt-10 inline-flex h-12 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-6 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
          >
            {t.journey.talk}
          </button>
        </div>
      </section>

      {/* 1–5 · paradas del viaje */}
      {sections.map(({ id, c }, index) => (
        <section key={id} id={id} className="flex h-[110vh] items-center">
          <div className="w-full px-6 md:px-12">
            <div className="mx-auto max-w-[1200px]">
              <p className="eyebrow mb-4">{`0${index + 1}`}</p>
              <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
                {c.title}
              </h2>
              <p className="mt-4 max-w-[40ch] font-mono text-sm leading-relaxed text-muted-foreground">
                {c.lead}
              </p>
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}
