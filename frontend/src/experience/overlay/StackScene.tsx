import { useState } from 'react';

import { useI18n } from '@/shared/lib/i18n';

import { Reveal, SceneSection } from './SceneSection';
import { StackPanel } from './StackPanel';

const CORE = 46;
const RINGS = [
  { r: 108, key: 'daily' },
  { r: 172, key: 'projects' },
  { r: 236, key: 'learning' },
] as const;

interface OrbitNode {
  name: string;
  x: number;
  y: number;
}

/** Coloca los nombres de un anillo en el círculo (unidades del viewBox 520).
 *  Cada anillo arranca en un ángulo distinto: si todos empiezan arriba, los
 *  primeros nodos se apilan en vertical. */
function place(items: string[], ring: (typeof RINGS)[number], ringIndex: number): OrbitNode[] {
  const start = -Math.PI / 2 + ringIndex * 0.9;
  return items.map((name, i) => {
    const angle = (i / Math.max(1, items.length)) * Math.PI * 2 + start;
    const round = (v: number) => Math.round(v * 100) / 100;
    return {
      name,
      x: round(260 + Math.cos(angle) * ring.r),
      y: round(260 + Math.sin(angle) * ring.r),
    };
  });
}

/** Nombres cortos para la órbita (los largos viven en el panel). */
function shortNames(items: string[], count: number): string[] {
  return items.filter((name) => name.length <= 16).slice(0, count);
}

/**
 * Escena 4 · Stack: LA ÓRBITA ES EL CONTENIDO. Máximo 12 nodos etiquetados
 * (5 de uso diario, 4 de proyectos, 3 aprendiendo) con distancia al núcleo =
 * nivel de evidencia. El resto de tecnologías vive en el panel "Stack
 * completo", agrupadas por evidencia. El texto lleva scrim: las partículas
 * de la nube nunca se dibujan sobre él (van detrás, en el canvas z-0).
 */
export function StackScene() {
  const { t } = useI18n();
  const [full, setFull] = useState(false);

  const daily = t.stack.groups.flatMap((group) => group.daily);
  const projects = t.stack.groups.flatMap((group) => group.projects);
  const learning = t.stack.now.learning;

  const nodes = [
    ...place(shortNames(daily, 5), RINGS[0], 0),
    ...place(shortNames(projects, 4), RINGS[1], 1),
    ...place(shortNames(learning, 3), RINGS[2], 2),
  ];

  return (
    <SceneSection id="scene-4" className="flex min-h-[110vh] items-start pb-28 pt-24 md:items-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">04</p>
            <h2 className="t-h2 font-bold text-foreground">{t.journey.scene4.title}</h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">{t.journey.scene4.lead}</p>
          </Reveal>

          <Reveal order={1} className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            {/* Órbita con los nodos etiquetados (la evidencia es la distancia) */}
            <div className="text-scrim">
              <div className="relative mx-auto w-full max-w-[520px]">
                <svg viewBox="0 0 520 520" className="h-auto w-full" aria-hidden="true">
                  {RINGS.map((ring) => (
                    <circle
                      key={ring.key}
                      cx={260}
                      cy={260}
                      r={ring.r}
                      fill="none"
                      stroke="hsl(var(--border))"
                      strokeDasharray="2 6"
                      opacity={0.6}
                    />
                  ))}
                  <circle cx={260} cy={260} r={CORE} fill="hsl(var(--accent) / 0.12)" stroke="hsl(var(--accent) / 0.5)" />
                  <text x={260} y={264} textAnchor="middle" className="fill-foreground svg-core-label">
                    {t.header.role}
                  </text>
                  {nodes.map((node) => (
                    <circle
                      key={node.name}
                      cx={node.x}
                      cy={node.y}
                      r={5}
                      className="fill-accent-strong"
                      opacity={0.9}
                    />
                  ))}
                </svg>
                {/* Etiquetas SIEMPRE visibles (DOM, 14 px fijos) */}
                {nodes.map((node) => (
                  <span
                    key={node.name}
                    className="orbit-label text-foreground"
                    style={{ left: `${node.x / 5.2}%`, top: `${node.y / 5.2}%` }}
                  >
                    {node.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Acceso al stack completo */}
            <div className="text-scrim space-y-6">
              <p className="max-w-[46ch] t-body text-muted-foreground">{t.stack.lead}</p>
              <button
                type="button"
                onClick={() => setFull(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-5 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
              >
                {t.stack.full} →
              </button>
            </div>
          </Reveal>
        </div>
      </div>

      <StackPanel open={full} onClose={() => setFull(false)} />
    </SceneSection>
  );
}
