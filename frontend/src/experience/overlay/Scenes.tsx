import { useI18n } from '@/shared/lib/i18n';

import { useExperience } from '../store';
import { AiLabScene } from './AiLabScene';
import { ContactScene } from './ContactScene';
import { ProjectsScene } from './ProjectsScene';
import { Reveal, SceneSection } from './SceneSection';
import { StackScene } from './StackScene';
import { TrajectoryScene } from './TrajectoryScene';

/**
 * El DOM semántico que define la altura de scroll y el contenido real
 * (SEO + accesibilidad). Un titular + una línea por escena; el detalle va en
 * paneles. El lienzo 3D vive detrás.
 */
export function Scenes() {
  const { t } = useI18n();
  const setChatOpen = useExperience((state) => state.setChatOpen);

  return (
    <main id="main" className="relative z-10">
      {/* 0 · Arranque */}
      <SceneSection id="scene-0" className="flex h-screen items-center justify-center">
        <div className="text-scrim px-6 text-center">
          <Reveal>
            <p className="eyebrow mb-5">{t.journey.scene0Eyebrow}</p>
            <h1 className="text-[clamp(2.75rem,1.5rem+6vw,6rem)] font-bold leading-none tracking-[-0.03em] text-foreground">
              {t.journey.scene0.title}
            </h1>
          </Reveal>
          <Reveal order={1}>
            <p className="mt-5 text-base leading-relaxed text-muted-foreground md:text-lg">
              {t.journey.scene0.lead}
            </p>
          </Reveal>
          <Reveal order={2}>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="mt-10 inline-flex h-12 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-6 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
            >
              {t.journey.talk}
            </button>
          </Reveal>
        </div>
      </SceneSection>

      {/* 1 · Proyectos */}
      <ProjectsScene />

      {/* 2 · AI Lab (cifras en vivo + pipeline) */}
      <AiLabScene />

      {/* 3 · Trayectoria */}
      <TrajectoryScene />

      {/* 4 · Stack */}
      <StackScene />

      {/* 5 · Contacto */}
      <ContactScene />
    </main>
  );
}
