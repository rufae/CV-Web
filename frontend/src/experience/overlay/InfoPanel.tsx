import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';
import { useFocusTrap } from '@/shared/lib/useFocusTrap';

export interface InfoBlock {
  label?: string;
  lines: string[];
}

interface InfoPanelProps {
  open: boolean;
  title: string;
  subtitle?: string;
  blocks: InfoBlock[];
  onClose: () => void;
}

/** Panel lateral genérico (detalle de trayectoria/stack). Escape y foco. */
export function InfoPanel({ open, title, subtitle, blocks, onClose }: InfoPanelProps) {
  const { t } = useI18n();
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

  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="animate-panel-in fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface/95 backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          {subtitle !== undefined && <p className="eyebrow mb-2">{subtitle}</p>}
          <h3 className="text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">{title}</h3>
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
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        {blocks.map((block, bi) => (
          <div key={bi}>
            {block.label !== undefined && (
              <p className="mono-label mb-3 text-accent-strong">{block.label}</p>
            )}
            <ul className="space-y-2">
              {block.lines.map((line) => (
                <li key={line} className="leading-relaxed text-foreground">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </aside>
  );
}
