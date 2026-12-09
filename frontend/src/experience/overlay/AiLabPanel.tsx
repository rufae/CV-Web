import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';
import { useFocusTrap } from '@/shared/lib/useFocusTrap';
import { useEvalReport, formatDecimal, formatPercent } from '@/shared/lib/eval-report';
import { useApiStatus } from '@/features/chat/useApiStatus';

interface AiLabPanelProps {
  open: boolean;
  onClose: () => void;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="tabular font-mono text-sm text-foreground">{value}</span>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-3">{title}</p>
      {children}
    </div>
  );
}

/** Panel de detalle del AI Lab: arquitectura, specs, estado, evaluación,
 *  guardarraíles, enlaces y reto (restaura el contenido completo). */
export function AiLabPanel({ open, onClose }: AiLabPanelProps) {
  const { t } = useI18n();
  const report = useEvalReport();
  const status = useApiStatus(open);
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const metrics = report.metrics ?? {};
  const gates = report.gates ?? {};
  const providers = status?.providers ?? [];
  const towerState = providers.find((p) => p.name === 'tower')?.state;
  const dellState = providers.find((p) => p.name === 'dell')?.state;
  const stateLabel = (s: string | undefined) =>
    s === 'up' ? t.aiLab.nodeStates.up : s === 'degraded' ? t.aiLab.nodeStates.degraded : t.aiLab.nodeStates.down;

  const evalRows = [
    { m: t.metrics.recall, v: formatDecimal(metrics.recall_at_k), th: formatDecimal(gates.recall_at_k, 2), ok: (metrics.recall_at_k ?? 0) >= (gates.recall_at_k ?? 0.9) },
    { m: t.metrics.refusal, v: formatPercent(metrics.refusal_recall, 0), th: formatPercent(gates.refusal_recall, 0), ok: (metrics.refusal_recall ?? 0) >= (gates.refusal_recall ?? 0.95) },
    { m: t.metrics.leaks, v: String(metrics.leaks ?? 0), th: String(gates.leaks ?? 0), ok: (metrics.leaks ?? 0) <= (gates.leaks ?? 0) },
  ];

  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={t.aiLab.title}
      className="animate-panel-in fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-surface/95 backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <p className="eyebrow mb-2">AI Lab</p>
          <h3 className="text-xl font-bold leading-tight text-foreground">{t.aiLab.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeCase}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-surface-subtle"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
        {/* Arquitectura */}
        <Block title={t.aiLab.architectureTitle}>
          <img
            src="/architecture.svg"
            alt={t.aiLab.diagramAlt}
            loading="lazy"
            className="w-full rounded-md border border-border bg-surface-subtle"
          />
        </Block>

        {/* Specs */}
        <Block title={t.aiLab.architectureTitle}>
          <ul className="space-y-2">
            {t.aiLab.specs.map((spec) => (
              <li key={spec} className="flex gap-3 text-sm leading-relaxed text-foreground">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-strong" />
                {spec}
              </li>
            ))}
          </ul>
        </Block>

        {/* Estado en vivo */}
        <Block title={t.aiLab.statusTitle}>
          <div className="space-y-1">
            <Row label={t.aiLab.tier} value={status?.tier ?? '—'} />
            <Row label={t.aiLab.nodeNames.tower} value={stateLabel(towerState)} />
            <Row label={t.aiLab.nodeNames.dell} value={stateLabel(dellState)} />
            {status?.p50_ms != null && (status.samples ?? 0) >= 20 && (
              <Row label={t.aiLab.p50} value={`${Math.round(status.p50_ms)} ms`} />
            )}
          </div>
        </Block>

        {/* Evaluación */}
        <Block title={t.aiLab.evalTitle}>
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="grid grid-cols-3 bg-surface-subtle px-3 py-2 font-mono text-xs uppercase tracking-wide text-muted-foreground">
              <span>{t.aiLab.tableMetric}</span>
              <span>{t.aiLab.tableValue}</span>
              <span>{t.aiLab.tableThreshold}</span>
            </div>
            {evalRows.map((row) => (
              <div key={row.m} className="grid grid-cols-3 border-t border-border px-3 py-2 text-sm">
                <span className="text-muted-foreground">{row.m}</span>
                <span className="tabular font-mono text-foreground">{row.v}</span>
                <span className={row.ok ? 'text-accent-strong' : 'text-danger'}>
                  {row.ok ? t.aiLab.pass : t.aiLab.fail} · {row.th}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {t.aiLab.reportFooter
              .replace('{cases}', String(report.cases ?? '—'))
              .replace('{model}', report.embed_model ?? '—')
              .replace('{date}', report.date ?? '—')}
          </p>
        </Block>

        {/* Guardarraíles */}
        <Block title={t.aiLab.guardsTitle}>
          <p className="text-sm leading-relaxed text-muted-foreground">
            <span className="text-foreground">{t.aiLab.canSeeTitle}:</span> {t.aiLab.canSeeText}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            <span className="text-foreground">{t.aiLab.wontDoTitle}:</span> {t.aiLab.wontDoText}
          </p>
        </Block>

        {/* Enlaces */}
        <Block title={t.aiLab.repo}>
          <div className="flex flex-col gap-2">
            <a
              href="https://github.com/rufae/CV-Web/blob/main/docs/evaluation.md"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-accent-strong hover:underline"
            >
              {t.aiLab.methodology} <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href="https://github.com/rufae/CV-Web"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-accent-strong hover:underline"
            >
              {t.aiLab.repo} <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </Block>

        {/* Reto */}
        <Block title={t.aiLab.challengeTitle}>
          <p className="text-sm leading-relaxed text-muted-foreground">{t.aiLab.challengeText}</p>
          <ul className="mt-3 space-y-2">
            {t.aiLab.challengePrompts.map((prompt) => (
              <li key={prompt} className="rounded-md border border-border bg-surface-subtle px-3 py-2 font-mono text-xs text-foreground">
                {prompt}
              </li>
            ))}
          </ul>
        </Block>
      </div>
    </aside>
  );
}
