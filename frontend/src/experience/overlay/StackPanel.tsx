import { X } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';

import { scrollToId } from '../scroll';
import { PanelShell } from './PanelShell';

interface StackPanelProps {
  open: boolean;
  onClose: () => void;
}

function Chips({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-full border border-border px-3 py-1.5 text-sm font-medium leading-none text-foreground"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function Section({ title, level, items }: { title: string; level?: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="eyebrow mb-3">{title}</p>
      {level !== undefined && <p className="mono-label mb-2 text-muted-foreground">{level}</p>}
      <Chips items={items} />
    </div>
  );
}

/**
 * Panel "Stack completo": TODA la pila agrupada por evidencia (uso diario /
 * en proyectos / aprendiendo), con enlace a la escena de proyectos donde cada
 * sistema demuestra dónde se usó. En la escena solo vive la órbita (≤12).
 */
export function StackPanel({ open, onClose }: StackPanelProps) {
  const { t } = useI18n();

  return (
    <PanelShell open={open} onClose={onClose} label={t.stack.full} className="animate-panel-in max-w-lg">
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <p className="eyebrow mb-2">{t.stack.eyebrow}</p>
          <h3 className="t-h2-sm font-bold text-foreground">{t.stack.title}</h3>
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
        {t.stack.groups.map((group) => (
          <div key={group.title} className="space-y-4">
            <p className="t-h2-sm font-semibold text-foreground">{group.title}</p>
            <Section title={t.stack.levels[0]} items={group.daily} />
            <Section title={t.stack.levels[1]} items={group.projects} />
          </div>
        ))}

        <Section title={t.stack.now.learningTitle} items={t.stack.now.learning} />

        <div className="border-t border-border pt-5">
          <button
            type="button"
            onClick={() => {
              onClose();
              scrollToId('scene-1');
            }}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent-strong hover:underline"
          >
            {t.stack.evidence} →
          </button>
        </div>
      </div>
    </PanelShell>
  );
}
