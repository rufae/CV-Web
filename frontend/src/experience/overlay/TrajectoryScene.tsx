import { useEffect, useRef, useState } from 'react';

import { FACTS } from '@/content/facts';
import { useI18n } from '@/shared/lib/i18n';

import { useExperience } from '../store';
import { InfoPanel, type InfoBlock } from './InfoPanel';
import { Reveal, SceneSection } from './SceneSection';

interface Node {
  year: string;
  title: string;
  subtitle: string;
  blocks: InfoBlock[];
}

/**
 * Escena 3 · Trayectoria: hilo con nodos (año + título); detalle en panel.
 *
 * Las FECHAS salen de `facts.json` (única fuente, generada desde el vault):
 * el periodo del CFGS, los de AePTIC tal cual figuran y el fin del Máster IIA.
 * Cada entrada DOM resalta SU nodo 3D
 * (hover, foco o entrada en el centro del scroll) y atenúa los demás; las
 * posiciones verticales de los nodos están calculadas para caer a la altura
 * de su entrada.
 */
export function TrajectoryScene() {
  const { t } = useI18n();
  const [active, setActive] = useState<Node | null>(null);
  const setTrajFocus = useExperience((state) => state.setTrajFocus);
  const [hover, setHover] = useState<number | null>(null);
  const [center, setCenter] = useState<number | null>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  const fullstack = t.experience.roles[0];
  const practicas = t.experience.roles[1];

  // ÚNICA fuente de fechas: facts.json (vault → build_facts.py).
  const cfgsFact = FACTS.education?.find((entry) => entry.id === 'cfgs-dam');
  const masterFact = FACTS.education?.find((entry) => entry.id === 'master-iia');
  const fullstackFact = FACTS.experience?.find((entry) => entry.role.includes('Full Stack'));
  const practicasFact = FACTS.experience?.find((entry) => entry.type === 'Prácticas');

  const nodes: Node[] = [
    {
      year: cfgsFact?.period ?? '—',
      title: t.education.cfgsTitle,
      subtitle: '',
      blocks: [{ label: t.education.cfgsCenter, lines: [t.education.cfgsText] }],
    },
    {
      year: practicasFact?.period ?? '—',
      title: practicas.title,
      subtitle: practicas.tag,
      blocks: [
        { label: practicas.summary, lines: practicas.bullets },
        { label: t.projects.stackLabel, lines: practicas.stack },
      ],
    },
    {
      year: fullstackFact?.period ?? '—',
      title: fullstack.title,
      subtitle: `${t.experience.company} · ${fullstack.tag}`,
      blocks: [
        { label: fullstack.summary, lines: fullstack.bullets },
        { label: t.projects.stackLabel, lines: fullstack.stack },
      ],
    },
    {
      year: masterFact?.period ?? '—',
      title: t.education.masterTitle,
      subtitle: t.education.masterCenter,
      blocks: [{ label: t.education.tfmTitle, lines: [t.education.tfmText] }],
    },
  ];

  // Resaltado DOM → 3D: el foco (hover/foco) manda; si no, la entrada que
  // cruza el centro del scroll. El nodo 3D lo lee en su propio frame.
  useEffect(() => {
    setTrajFocus(hover ?? center);
    return () => setTrajFocus(null);
  }, [hover, center, setTrajFocus]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = itemRefs.current.indexOf(entry.target as HTMLLIElement);
          if (index >= 0) setCenter(index);
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );
    itemRefs.current.forEach((element) => {
      if (element !== null) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <SceneSection id="scene-3" className="flex min-h-[110vh] items-start pb-28 pt-32 md:items-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">03</p>
            <h2 className="t-h2 font-bold text-foreground">{t.journey.scene3.title}</h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">{t.journey.scene3.lead}</p>
          </Reveal>

          <Reveal order={1}>
            <ol className="mt-12 max-w-3xl">
              {nodes.map((node, i) => (
                <li
                  key={i}
                  ref={(element) => {
                    itemRefs.current[i] = element;
                  }}
                  className="relative border-l border-border pb-8 pl-8 last:pb-0"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent-strong"
                  />
                  <button
                    type="button"
                    data-traj-index={i}
                    onClick={() => setActive(node)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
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
                    <span
                      aria-hidden="true"
                      className="mt-2 inline-block font-mono text-xs text-accent-strong opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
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
