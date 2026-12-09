import { useState } from 'react';

import { useApiStatus } from '@/features/chat/useApiStatus';
import { useI18n } from '@/shared/lib/i18n';
import { useEvalReport, formatDecimal, formatPercent } from '@/shared/lib/eval-report';
import { formatLatency } from '@/shared/lib/format-latency';

import { AiLabPanel } from './AiLabPanel';

/** Escena 2 · AI Lab: 3 cifras grandes en vivo + pipeline (3D) + panel de detalle. */
export function AiLabScene() {
  const { t } = useI18n();
  const report = useEvalReport();
  const status = useApiStatus(true);
  const [detail, setDetail] = useState(false);

  const metrics = report.metrics ?? {};
  const recall = formatDecimal(metrics.recall_at_k);
  const refusal = formatPercent(metrics.refusal_recall, 0);
  const leaks = String(metrics.leaks ?? 0);

  // Gate de latencia: solo con >= 20 muestras (n=1 no es un p50 real).
  const samples = status?.samples ?? 0;
  const latency = samples >= 20 ? formatLatency(status?.p50_ms ?? null) : null;

  const providers = status?.providers ?? [];
  const towerState = providers.find((p) => p.name === 'tower')?.state;
  const dellState = providers.find((p) => p.name === 'dell')?.state;
  const stateLabel = (s: string | undefined) =>
    s === 'up' ? t.aiLab.nodeStates.up : s === 'degraded' ? t.aiLab.nodeStates.degraded : t.aiLab.nodeStates.down;

  const figures = [
    { value: recall, label: t.metrics.recall },
    { value: refusal, label: t.metrics.refusal },
    { value: leaks, label: t.metrics.leaks },
  ];

  return (
    <section id="scene-2" className="flex min-h-[110vh] items-center">
      <div className="w-full px-6 md:px-12">
        <div className="text-scrim mx-auto max-w-[1200px]">
          <p className="eyebrow mb-4">02</p>
          <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
            {t.journey.scene2.title}
          </h2>
          <p className="mt-4 max-w-[44ch] font-mono text-sm leading-relaxed text-muted-foreground">
            {t.journey.scene2.lead}
          </p>

          {/* Solo 3 cifras, grandes y en mono */}
          <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
            {figures.map((fig) => (
              <div key={fig.label}>
                <div className="tabular font-mono text-[clamp(2.5rem,1.5rem+4vw,4.5rem)] leading-none text-accent-strong">
                  {fig.value}
                </div>
                <div className="mono-label mt-3 text-muted-foreground">{fig.label}</div>
              </div>
            ))}
          </div>

          {/* Latencia: solo si hay >= 20 muestras (evita el "p50" de 1 muestra) */}
          {latency !== null && (
            <p className="mt-6 font-mono text-xs text-muted-foreground">
              {t.metrics.latency}: {latency} · n={samples}
            </p>
          )}

          {/* Etapas del pipeline + estado de nodos (etiquetas en DOM, nunca solo hover) */}
          <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
            {t.aiLab.steps.map((step, i) => (
              <span key={step} className="flex items-center gap-3">
                {i > 0 && <span aria-hidden="true" className="text-accent-strong">→</span>}
                {step}
              </span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 font-mono text-xs uppercase tracking-[0.08em]">
            <span className="text-foreground">
              {t.aiLab.nodeNames.tower} <span className={towerState === 'up' ? 'text-accent-strong' : 'text-muted-foreground'}>· {stateLabel(towerState)}</span>
            </span>
            <span className="text-foreground">
              {t.aiLab.nodeNames.dell} <span className={dellState === 'up' ? 'text-accent-strong' : 'text-muted-foreground'}>· {stateLabel(dellState)}</span>
            </span>
          </div>
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            {t.metrics.dataset} n={report.cases ?? '—'} · {report.date ?? '—'}
          </p>

          <button
            type="button"
            onClick={() => setDetail(true)}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-5 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
          >
            {t.aiLab.detail} →
          </button>
        </div>
      </div>

      <AiLabPanel open={detail} onClose={() => setDetail(false)} />
    </section>
  );
}
