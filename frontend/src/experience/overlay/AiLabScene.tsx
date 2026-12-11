import { useState } from 'react';

import { useApiStatus } from '@/features/chat/useApiStatus';
import { useI18n } from '@/shared/lib/i18n';
import { useEvalReport, formatDecimal, formatPercent } from '@/shared/lib/eval-report';
import { formatLatency } from '@/shared/lib/format-latency';

import { routerView } from '../router-state';
import { useExperience } from '../store';
import { AiLabPanel } from './AiLabPanel';
import { Reveal, SceneSection } from './SceneSection';

/** Diagrama estático del pipeline para modo simple / reduced-motion: el
 *  grafo completo, sin WebGL (la consulta queda fija en el póster). */
function StaticPipeline() {
  const { t } = useI18n();
  const nodes = [t.aiLab.pipelineNodes.retrieval, t.aiLab.pipelineNodes.guards, t.aiLab.pipelineNodes.router, t.aiLab.pipelineNodes.response];
  const xs = [60, 233, 406, 580];
  return (
    <svg viewBox="0 0 640 150" className="w-full max-w-[640px]" aria-hidden="true">
      <line x1={xs[0]} y1={50} x2={xs[3]} y2={50} stroke="hsl(var(--accent) / 0.55)" strokeWidth={2} />
      {/* Bifurcación del router hacia los dos nodos de inferencia */}
      <line x1={xs[2]} y1={50} x2={330} y2={112} stroke="hsl(var(--border))" strokeWidth={1.5} />
      <line x1={xs[2]} y1={50} x2={482} y2={112} stroke="hsl(var(--border))" strokeWidth={1.5} />
      {xs.map((x, i) => (
        <g key={i}>
          <circle cx={x} cy={50} r={9} fill="hsl(var(--accent))" opacity={0.9} />
          <text x={x} y={78} textAnchor="middle" fontSize={12} className="fill-muted-foreground" fontFamily="monospace">
            {nodes[i]}
          </text>
        </g>
      ))}
      {[
        { x: 330, label: t.aiLab.nodeNames.tower },
        { x: 482, label: t.aiLab.nodeNames.dell },
      ].map((sub) => (
        <g key={sub.x}>
          <circle cx={sub.x} cy={112} r={6} fill="hsl(var(--muted-foreground) / 0.7)" />
          <text x={sub.x} y={134} textAnchor="middle" fontSize={12} className="fill-muted-foreground" fontFamily="monospace">
            {sub.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Escena 2 · AI Lab.
 *
 *  El pipeline animado (3D, nodos etiquetados) es la ÚNICA explicación del
 *  flujo: sin línea mono de etapas. Dos franjas que nunca se solapan:
 *  cifras + fuentes arriba, grafo abajo. El router muestra UN único estado. */
export function AiLabScene() {
  const { t } = useI18n();
  const report = useEvalReport();
  const status = useApiStatus(true);
  const staticMode = useExperience((state) => state.staticMode);
  const [detail, setDetail] = useState(false);

  const metrics = report.metrics ?? {};
  const recall = formatDecimal(metrics.recall_at_k);
  const refusal = formatPercent(metrics.refusal_recall, 0);
  const leaks = String(metrics.leaks ?? 0);

  // Gate de latencia: solo con >= 20 muestras (n=1 no es un p50 real).
  const samples = status?.samples ?? 0;
  const latency = samples >= 20 ? formatLatency(status?.p50_ms ?? null) : null;

  // Estado del router: UN único estado principal derivado de /api/status.
  const providers = status?.providers ?? [];
  const towerState = providers.find((p) => p.name === 'tower')?.state;
  const dellState = providers.find((p) => p.name === 'dell')?.state;
  const router = routerView(towerState, dellState, status?.tier);

  const routerLabels: Record<'tower' | 'dell', string> = {
    tower: t.aiLab.router.primary,
    dell: t.aiLab.router.secondary,
  };

  const figures = [
    { value: recall, label: t.metrics.recall },
    { value: refusal, label: t.metrics.refusal },
    { value: leaks, label: t.metrics.leaks },
  ];

  const nodes = t.aiLab.pipelineNodes;

  return (
    <SceneSection id="scene-2" className="flex min-h-[110vh] items-start pb-28 pt-24 md:items-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          {/* FRANJA 1 · titular + cifras + fuentes */}
          <div className="text-scrim">
            <Reveal>
              <p className="eyebrow mb-4">02</p>
              <h2 className="t-h2 font-bold text-foreground">
                {t.journey.scene2.title}
              </h2>
              <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">
                {t.journey.scene2.lead}
              </p>
            </Reveal>

            <Reveal order={1}>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-3 sm:gap-8">
              {figures.map((fig) => (
                <div key={fig.label}>
                  <div className="t-figure text-accent-strong">
                    {fig.value}
                  </div>
                  <div className="mono-label mt-3 text-muted-foreground">{fig.label}</div>
                </div>
              ))}
            </div>

            {/* Fuente de las cifras: UNA línea corta (n y fecha). Los
                umbrales viven en el panel de detalle ("ver umbrales"). */}
            <p className="mt-4 font-mono text-xs leading-relaxed text-muted-foreground sm:mt-6">
              n={report.cases ?? '—'} · {report.date ?? '—'} ·{' '}
              <button
                type="button"
                onClick={() => setDetail(true)}
                className="inline-flex min-h-11 items-center align-middle underline underline-offset-2 text-accent-strong transition-colors hover:text-foreground"
              >
                {t.aiLab.showThresholds}
              </button>
            </p>

            {/* Latencia: solo si hay >= 20 muestras (evita el "p50" de 1 muestra) */}
            {latency !== null && (
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                {t.metrics.latency}: {latency} · n={samples}
              </p>
            )}
            </Reveal>
          </div>

          {/* FRANJA 2 · grafo del pipeline (el 3D se ve a través; sin texto) */}
          <div className="graph-band mt-5 min-h-[26vh] md:min-h-[32vh]">
            {/* Modo simple / reduced-motion: el pipeline completo, estático. */}
            {staticMode && (
              <div className="flex justify-center">
                <StaticPipeline />
              </div>
            )}
            {/* Equivalente accesible del grafo (el canvas es aria-hidden). */}
            <ol className="sr-only">
              <li>{nodes.retrieval}</li>
              <li>{nodes.guards}</li>
              <li>{nodes.router}</li>
              <li>{nodes.response}</li>
            </ol>
          </div>

          {/* Estado del router (único) + entrada al detalle */}
          <Reveal order={2}>
            <div className="text-scrim flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono text-xs uppercase tracking-[0.04em]">
              {router.offline ? (
                <span className="text-danger">{t.aiLab.router.offline}</span>
              ) : (
                router.rows.map((row) => (
                  <p key={row.key} className={row.serving ? 'text-accent-strong' : 'text-muted-foreground'}>
                    {routerLabels[row.key]} ·{' '}
                    {row.serving ? t.aiLab.router.serving : row.up ? t.aiLab.router.standby : t.aiLab.nodeStates.down}
                  </p>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setDetail(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-5 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
            >
              {t.aiLab.detail} →
            </button>
            </div>
          </Reveal>
        </div>
      </div>

      <AiLabPanel open={detail} onClose={() => setDetail(false)} />
    </SceneSection>
  );
}
