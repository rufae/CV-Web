import { X } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';

import { PanelShell } from './PanelShell';

interface PrivacyPanelProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Panel de privacidad con la política EXISTENTE del contenido (t.privacy):
 * qué se hace con el formulario, qué no, sin cookies y derechos RGPD. Solo se
 * renderiza abierto: la dirección de contacto no aparece en el HTML inicial.
 */
export function PrivacyPanel({ open, onClose }: PrivacyPanelProps) {
  const { t } = useI18n();
  const privacy = t.privacy;

  return (
    <PanelShell open={open} onClose={onClose} label={privacy.title} className="animate-panel-in max-w-lg">
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <p className="eyebrow mb-2">{t.contact.eyebrow}</p>
          <h3 className="t-h2-sm font-bold text-foreground">{privacy.title}</h3>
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
        <p className="t-body text-muted-foreground">{privacy.intro}</p>

        {privacy.blocks.map((block) => (
          <div key={block.title}>
            <p className="mono-label mb-2 text-accent-strong">{block.title}</p>
            <p className="t-body-sm text-muted-foreground">{block.text}</p>
          </div>
        ))}

        <p className="t-body-sm text-muted-foreground">{privacy.noThirdParties}</p>

        <div className="border-t border-border pt-5">
          <p className="mono-label mb-2 text-accent-strong">{privacy.rightsTitle}</p>
          <p className="t-body-sm text-muted-foreground">{privacy.rightsText}</p>
        </div>
      </div>
    </PanelShell>
  );
}
