import { useI18n } from '@/shared/lib/i18n';

import { useExperience } from '../store';
import { AiLabScene } from './AiLabScene';
import { ProjectsScene } from './ProjectsScene';

/**
 * El DOM semántico que define la altura de scroll y el contenido real
 * (SEO + accesibilidad). Un titular + una línea por escena; el detalle va en
 * paneles. El lienzo 3D vive detrás.
 */
export function Scenes() {
  const { t } = useI18n();
  const setChatOpen = useExperience((state) => state.setChatOpen);

  const later = [
    { id: 'scene-3', num: '03', c: t.journey.scene3 },
    { id: 'scene-4', num: '04', c: t.journey.scene4 },
    { id: 'scene-5', num: '05', c: t.journey.scene5 },
  ];

  return (
    <main id="main" className="relative z-10">
      {/* 0 · Arranque */}
      <section id="scene-0" className="flex h-screen items-center justify-center">
        <div className="text-scrim px-6 text-center">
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

      {/* 1 · Proyectos */}
      <ProjectsScene />

      {/* 2 · AI Lab (cifras en vivo + pipeline) */}
      <AiLabScene />

      {/* 3–5 · paradas del viaje */}
      {later.map(({ id, num, c }) => (
        <section key={id} id={id} className="flex min-h-[110vh] items-center">
          <div className="w-full px-6 md:px-12">
            <div className="text-scrim mx-auto max-w-[1200px]">
              <p className="eyebrow mb-4">{num}</p>
              <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
                {c.title}
              </h2>
              <p className="mt-4 max-w-[42ch] font-mono text-sm leading-relaxed text-muted-foreground">
                {c.lead}
              </p>
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}
