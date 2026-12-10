import { useState } from 'react';

import { useI18n } from '@/shared/lib/i18n';

import { InfoPanel, type InfoBlock } from './InfoPanel';
import { Reveal, SceneSection } from './SceneSection';

interface Node {
  year: string;
  title: string;
  subtitle: string;
  blocks: InfoBlock[];
}

/** Escena 3 · Trayectoria: hilo con nodos (año + título); detalle en panel. */
export function TrajectoryScene() {
  const { t } = useI18n();
  const [active, setActive] = useState<Node | null>(null);

  const fullstack = t.experience.roles[0];
  const practicas = t.experience.roles[1];

  const nodes: Node[] = [
    {
      year: '2023–2025',
      title: t.education.cfgsTitle,
      subtitle: '',
      blocks: [
        { label: t.education.cfgsCenter, lines: [t.education.cfgsText] },
      ],
    },
    {
      year: practicas.period,
      title: practicas.title,
      subtitle: practicas.tag,
      blocks: [
        { label: practicas.summary, lines: practicas.bullets },
        { label: t.projects.stackLabel, lines: practicas.stack },
      ],
    },
    {
      year: fullstack.period,
      title: fullstack.title,
      subtitle: `${t.experience.company} · ${fullstack.tag}`,
      blocks: [
        { label: fullstack.summary, lines: fullstack.bullets },
        { label: t.projects.stackLabel, lines: fullstack.stack },
      ],
    },
    {
      year: t.education.masterPeriod,
      title: t.education.masterTitle,
      subtitle: t.education.masterCenter,
      blocks: [{ label: t.education.tfmTitle, lines: [t.education.tfmText] }],
    },
  ];

  return (
    <SceneSection id="scene-3">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">03</p>
            <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {t.journey.scene3.title}
            </h2>
            <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted-foreground">
              {t.journey.scene3.lead}
            </p>
          </Reveal>

          <Reveal order={1}>
            <ol className="mt-12 max-w-3xl">
            {nodes.map((node, i) => (
              <li key={i} className="relative border-l border-border pb-8 pl-8 last:pb-0">
                <span
                  aria-hidden="true"
                  className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent-strong"
                />
                <button
                  type="button"
                  onClick={() => setActive(node)}
                  className="group block w-full text-left"
                >
                  <span className="mono-label text-accent-strong">{node.year}</span>
                  <span className="mt-1 block text-xl font-bold leading-tight text-foreground transition-colors group-hover:text-accent-strong">
                    {node.title}
                  </span>
                  {node.subtitle !== '' && (
                    <span className="mt-1 block font-mono text-xs text-muted-foreground">
                      {node.subtitle}
                    </span>
                  )}
                  <span aria-hidden="true" className="mt-2 inline-block font-mono text-xs text-accent-strong opacity-0 transition-opacity group-hover:opacity-100">
                    → {t.common.openCase}
                  </span>
                </button>
              </li>
            ))}
            </ol>
          </Reveal>
        </div>
      </div>

      <InfoPanel
        open={active !== null}
        title={active?.title ?? ''}
        subtitle={active?.subtitle}
        blocks={active?.blocks ?? []}
        onClose={() => setActive(null)}
      />
    </SceneSection>
  );
}
