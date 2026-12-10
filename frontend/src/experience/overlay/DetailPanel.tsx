import { ArrowUpRight, X } from 'lucide-react';

import type { CaseStudy } from '@/content/dictionary';
import { useI18n } from '@/shared/lib/i18n';
import { fillReportPlaceholders, useEvalReport } from '@/shared/lib/eval-report';

import { PanelShell } from './PanelShell';

interface DetailPanelProps {
  item: CaseStudy | null;
  onClose: () => void;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mono-label mb-3 text-accent-strong">{label}</p>
      {children}
    </div>
  );
}

/** Panel lateral de detalle de proyecto (progressive disclosure). */
export function DetailPanel({ item, onClose }: DetailPanelProps) {
  const { t } = useI18n();
  const report = useEvalReport();
  const open = item !== null;

  return (
    <PanelShell open={open} onClose={onClose} label={item?.title ?? ''} className="animate-panel-in">
      {item !== null && (
        <>
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
            <div>
              <p className="eyebrow mb-2">{item.type}</p>
              <h3 className="t-h2-sm font-bold tracking-[-0.01em] text-foreground">
                {item.title}
              </h3>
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
            <Section label={t.projects.problemLabel}>
              <p className="leading-relaxed text-muted-foreground">{item.problem}</p>
            </Section>

            <Section label={t.projects.builtLabel}>
              <ul className="space-y-2">
                {item.built.map((line) => (
                  <li key={line} className="flex gap-3 leading-relaxed text-foreground">
                    <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-strong" />
                    {line}
                  </li>
                ))}
              </ul>
            </Section>

            <Section label={t.projects.resultsLabel}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {item.results.map((result) => (
                  <div key={result.label} className="rounded-lg border border-border bg-surface-subtle p-3">
                    <div className="tabular font-mono text-lg font-semibold text-accent-strong">
                      {fillReportPlaceholders(result.value, report)}
                    </div>
                    <div className="mt-1 text-sm leading-snug text-muted-foreground">
                      {result.label}
                    </div>
                    {result.source !== undefined && (
                      <div className="mt-1 font-mono text-xs leading-snug text-muted-foreground">
                        {fillReportPlaceholders(result.source, report)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Section>

            <Section label={t.projects.decisionsLabel}>
              <ul className="space-y-2">
                {item.decisions.map((line) => (
                  <li key={line} className="flex gap-3 leading-relaxed text-foreground">
                    <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
                    {line}
                  </li>
                ))}
              </ul>
            </Section>

            <Section label={t.projects.learningsLabel}>
              <ul className="space-y-2">
                {item.learnings.map((line) => (
                  <li key={line} className="leading-relaxed text-muted-foreground">— {line}</li>
                ))}
              </ul>
            </Section>

            <Section label={t.projects.stackLabel}>
              <div className="flex flex-wrap gap-2">
                {item.stack.map((tech) => (
                  <span key={tech} className="mono-label rounded-full border border-border bg-surface-subtle px-2.5 py-1 text-muted-foreground">
                    {tech}
                  </span>
                ))}
              </div>
            </Section>
          </div>

          {item.repo !== undefined && (
            <div className="border-t border-border px-6 py-4">
              <a
                href={item.repo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-mono text-sm text-accent-strong hover:underline"
              >
                {t.projects.repo}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          )}
        </>
      )}
    </PanelShell>
  );
}
