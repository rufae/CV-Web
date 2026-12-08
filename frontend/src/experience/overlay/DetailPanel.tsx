import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';

import type { CaseStudy } from '@/content/dictionary';
import { useI18n } from '@/shared/lib/i18n';
import { useFocusTrap } from '@/shared/lib/useFocusTrap';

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

/** Panel lateral de detalle (progressive disclosure). Entrada con CSS, Escape y foco. */
export function DetailPanel({ item, onClose }: DetailPanelProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const open = item !== null;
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

  if (item === null) return null;

  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className="animate-panel-in fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface/95 backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <p className="eyebrow mb-2">{item.type}</p>
          <h3 className="text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">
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
                  {result.value}
                </div>
                <div className="mt-1 text-[0.8125rem] leading-snug text-muted-foreground">
                  {result.label}
                </div>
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
    </aside>
  );
}
